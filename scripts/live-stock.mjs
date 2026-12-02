#!/usr/bin/env node
/**
 * Build public/live-stock.json from read-only sources:
 *
 *   noon    Partner API — GetStock (/v1/stock-list) + GetPricing
 *           (/pricing/v1/pricing/get).                needs NOON_CREDENTIALS_JSON + NOON_WAREHOUSE_CODE
 *   amazon  Apify actor `saswave/amazon-product-scraper` (search-free, per-ASIN).
 *                                                          needs APIFY_TOKEN
 *
 * Each source is independent: if one fails or its secret is missing, the other
 * still publishes, and the previous `live-stock.json` is used as a base so a
 * failing source never wipes good data.
 *
 * Output: public/live-stock.json  (published to the `data` branch by CI)
 *
 * The first run is a smoke test: raw responses are printed so the payload shape
 * (per-size vs per-colour stock) can be confirmed.
 */

import { createSign } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const NOON_BASE = "https://noon-api-gateway.noon.partners";
const UA = "GYFashionSync/1.0";
const SIZES = ["1", "2", "3", "4"];
const PREVIOUS_URL =
  "https://raw.githubusercontent.com/YossefKhalil/Gy-Fashion-Store/data/live-stock.json";

const root = new URL("..", import.meta.url);
const readText = (p) => readFileSync(new URL(p, root), "utf8");
const num = (v) => {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null;
};

const marketplace = JSON.parse(readText("src/data/marketplace.json"));

// ---------------------------------------------------------------------------
// noon (read-only)
// ---------------------------------------------------------------------------

const noonSkusFor = (id) => {
  const value = marketplace.noon.skus[id];
  return typeof value === "string" ? { all: value } : value;
};

function parseNoonCreds(raw) {
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    json = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  }
  const pick = (...keys) =>
    keys.map((k) => json[k]).find((v) => typeof v === "string" && v.trim().length);
  const private_key = pick("private_key", "privateKey", "privateKeyPem", "key", "private");
  const key_id = pick("key_id", "keyId", "kid", "keyID");
  const project_code = pick("project_code", "projectCode", "project", "default_project_code");
  console.log("[noon][creds] top-level keys:", Object.keys(json).join(", "));
  if (!private_key || !key_id || !project_code) throw new Error("noon creds: missing private_key/key_id/project_code");
  return { private_key, key_id, project_code };
}

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

async function noonLogin(creds) {
  const header = { alg: "RS256", typ: "JWT" };
  const payload = { sub: creds.key_id, iat: Math.floor(Date.now() / 1000), jti: crypto.randomUUID() };
  const input = `${b64url(header)}.${b64url(payload)}`;
  const signer = createSign("RSA-SHA256");
  signer.update(input);
  const token = `${input}.${signer.sign(creds.private_key, "base64url")}`;

  const res = await fetch(`${NOON_BASE}/identity/public/v1/api/login`, {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/json" },
    body: JSON.stringify({ token, default_project_code: creds.project_code }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`noon login ${res.status}: ${text}`);
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error(`noon login: no session cookie. body: ${text}`);
  return cookie;
}

async function noonPost(cookie, path, body) {
  const res = await fetch(`${NOON_BASE}${path}`, {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`noon ${path} ${res.status}: ${text}`);
  return JSON.parse(text);
}

const itemsOf = (res) => (Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : []);
const statusFor = (qty) => (qty == null ? null : qty <= 0 ? "sold_out" : qty === 1 ? "low_stock" : "in_stock");

/** @returns {Record<string, { price: number|null, noon: { sizes: Record<string,string> } }>|null} */
async function fetchNoon() {
  const rawCreds = (process.env.NOON_CREDENTIALS_JSON || "").trim();
  const warehouse = (process.env.NOON_WAREHOUSE_CODE || "").trim();
  if (!rawCreds) {
    console.log("[noon][skip] NOON_CREDENTIALS_JSON not set.");
    return null;
  }
  try {
    const cookie = await noonLogin(parseNoonCreds(rawCreds));

    // Discovery: list warehouses so the FBPI warehouse code can be read from the log.
    try {
      const wh = await noonPost(cookie, "/v1/warehouses/list", {});
      console.log("[noon] /v1/warehouses/list:\n" + JSON.stringify(wh, null, 2));
    } catch (error) {
      console.warn("[noon] warehouse list failed: " + error.message);
    }

    if (!warehouse) {
      console.log(
        "[noon][skip] NOON_WAREHOUSE_CODE not set — read the code from the warehouse list above, add it as a secret, and re-run.",
      );
      return null;
    }

    const ids = Object.keys(marketplace.noon.skus);
    const skus = [...new Set(ids.flatMap((id) => Object.values(noonSkusFor(id))))];
    console.log(`[noon] logged in. Querying ${skus.length} SKU(s) at ${warehouse}.`);

    const stockRaw = await noonPost(cookie, "/v1/stock-list", {
      items: skus.map((partner_sku) => ({ warehouse_code: warehouse, partner_sku })),
    });
    console.log("[noon] /v1/stock-list:\n" + JSON.stringify(stockRaw, null, 2));

    let priceRaw = null;
    try {
      priceRaw = await noonPost(cookie, "/pricing/v1/pricing/get", {
        items: skus.map((partner_sku) => ({ partner_sku, country_code: "eg" })),
      });
      console.log("[noon] /pricing/v1/pricing/get:\n" + JSON.stringify(priceRaw, null, 2));
    } catch (error) {
      console.warn("[noon] price read failed (Pricing scope?): " + error.message);
    }

    const stockBySku = new Map();
    for (const it of itemsOf(stockRaw)) {
      const sku = it.partner_sku ?? it.sku;
      const qty = num(it.qty ?? it.quantity ?? it.available_qty ?? it.available ?? it.stock);
      if (sku) stockBySku.set(sku, qty);
    }
    const priceBySku = new Map();
    for (const it of itemsOf(priceRaw)) {
      const sku = it.partner_sku ?? it.sku;
      const price = num(it.price);
      if (sku && price != null) priceBySku.set(sku, price);
    }

    const out = {};
    for (const id of ids) {
      const mapping = noonSkusFor(id);
      const sizes = {};
      let price = null;
      if (mapping.all) {
        const status = statusFor(stockBySku.get(mapping.all));
        if (status) for (const s of SIZES) sizes[s] = status;
        price = priceBySku.get(mapping.all) ?? null;
      } else {
        for (const [size, sku] of Object.entries(mapping)) {
          const status = statusFor(stockBySku.get(sku));
          if (status) sizes[size] = status;
        }
        for (const sku of Object.values(mapping)) {
          const p = priceBySku.get(sku);
          if (p != null) {
            price = p;
            break;
          }
        }
      }
      out[id] = { price, noon: { sizes } };
    }
    console.log("[noon] ok.");
    return out;
  } catch (error) {
    console.error("[noon][error] " + (error instanceof Error ? error.message : String(error)));
    return null;
  }
}

// ---------------------------------------------------------------------------
// Amazon (Apify — read-only)
// ---------------------------------------------------------------------------

const pick = (item) => ({
  asin: item?.asin,
  price: item?.price,
  currency: item?.currency,
  availability: item?.availability,
  availability_text: item?.availability_text,
});

/** @returns {Record<string, { amazon: { price: number|null, sizes: Record<string,string> } }>|null} */
async function fetchAmazon() {
  const token = (process.env.APIFY_TOKEN || "").trim();
  if (!token) {
    console.log("[amazon][skip] APIFY_TOKEN not set.");
    return null;
  }
  const domain = marketplace.amazon.domain ?? "www.amazon.eg";
  const asins = [...new Set(Object.values(marketplace.amazon.asins))];
  if (!asins.length) return null;

  try {
    const url = `https://api.apify.com/v2/acts/saswave~amazon-product-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amazon_domain: domain, asins }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Apify ${res.status}: ${text.slice(0, 500)}`);
    const items = JSON.parse(text);
    if (!Array.isArray(items)) throw new Error(`Apify: expected an array, got ${text.slice(0, 300)}`);
    console.log(`[amazon] ${items.length} item(s):\n` + JSON.stringify(items.map(pick), null, 2));

    const byAsin = new Map();
    for (const it of items) if (it?.asin) byAsin.set(String(it.asin).toUpperCase(), it);

    const out = {};
    for (const id of Object.keys(marketplace.amazon.asins)) {
      const it = byAsin.get(String(marketplace.amazon.asins[id]).toUpperCase());
      if (!it) continue;
      let available = null;
      if (typeof it.availability === "boolean") available = it.availability;
      else if (typeof it.availability_text === "string" && it.availability_text.trim())
        available = /in stock/i.test(it.availability_text);
      const sizes = {};
      if (available !== null) for (const s of SIZES) sizes[s] = available ? "in_stock" : "sold_out";
      out[id] = { amazon: { price: num(it.price), sizes } };
    }
    console.log("[amazon] ok.");
    return out;
  } catch (error) {
    console.error("[amazon][error] " + (error instanceof Error ? error.message : String(error)));
    return null;
  }
}

// ---------------------------------------------------------------------------
// Base (previous published file, best-effort), merge, write
// ---------------------------------------------------------------------------

async function loadPrevious() {
  try {
    const res = await fetch(PREVIOUS_URL, { cache: "no-store" });
    if (!res.ok) return { products: {} };
    const data = await res.json();
    return data && typeof data === "object" && data.products ? data : { products: {} };
  } catch {
    return { products: {} };
  }
}

const [previous, noon, amazon] = await Promise.all([loadPrevious(), fetchNoon(), fetchAmazon()]);

const hasPrevious = Object.keys(previous.products ?? {}).length > 0;
const attempted = Boolean(
  (process.env.NOON_CREDENTIALS_JSON || "").trim() || (process.env.APIFY_TOKEN || "").trim(),
);

if (!noon && !amazon && !hasPrevious) {
  if (attempted) {
    console.error("[error] every configured source failed and there is no previous file. Nothing written.");
    process.exit(1);
  }
  console.log("[skip] no sources configured yet (no noon / Amazon secrets). Nothing written.");
  process.exit(0);
}

const products = { ...(previous.products ?? {}) };
const ids = new Set([
  ...Object.keys(previous.products ?? {}),
  ...Object.keys(noon ?? {}),
  ...Object.keys(amazon ?? {}),
]);
for (const id of ids) {
  const merged = { ...(products[id] ?? {}) };
  if (noon?.[id]) Object.assign(merged, noon[id]);
  if (amazon?.[id]) Object.assign(merged, amazon[id]);
  // Headline price prefers noon, then Amazon.
  merged.price = merged.noon?.price ?? merged.amazon?.price ?? merged.price ?? null;
  products[id] = merged;
}

const out = {
  generated_at: new Date().toISOString(),
  currency: marketplace.noon?.currency ?? "EGP",
  sources: { noon: noon ? "ok" : "stale", amazon: amazon ? "ok" : "stale" },
  products,
};

mkdirSync(new URL("public/", root), { recursive: true });
writeFileSync(new URL("public/live-stock.json", root), JSON.stringify(out, null, 2) + "\n");
console.log("[done] wrote public/live-stock.json");

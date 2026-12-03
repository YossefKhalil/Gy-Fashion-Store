#!/usr/bin/env node
/**
 * Build public/live-stock.json from read-only sources:
 *
 *   noon    Partner API — Catalog Offer read:
 *           GET /offer/v1/product/{partner_sku}  → price + active_net_stock + live_status
 *           (works with the "catalog viewer" scope; no Pricing / warehouse scope needed)
 *                                                        needs NOON_CREDENTIALS_JSON
 *   amazon  Apify actor `saswave/amazon-product-scraper` (search-free, per-ASIN).
 *                                                        needs APIFY_TOKEN
 *
 * Each source is independent: if one fails or its secret is missing, the other
 * still publishes, and the previous `live-stock.json` is used as a base so a
 * failing source never wipes good data.
 *
 * Output: public/live-stock.json  (published to the `data` branch by CI)
 *
 * The first run is a smoke test: raw responses are printed so the payload shape
 * can be confirmed.
 */

import { createSign } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const NOON_BASE = "https://noon-api-gateway.noon.partners";
const UA = "GYFashionSync/1.0";
const SIZES = ["1", "2", "3", "4"];
const COUNTRY = "eg";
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
// noon (read-only) — Catalog Offer read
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

async function noonGet(cookie, path) {
  const res = await fetch(`${NOON_BASE}${path}`, {
    headers: { "User-Agent": UA, Accept: "application/json", Cookie: cookie },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`noon ${path} ${res.status}: ${text}`);
  return JSON.parse(text);
}

/** Prefer the noon Egypt offer, else the first Egypt offer. */
const pickEgOffer = (offer) => {
  const offers = Array.isArray(offer?.offers) ? offer.offers : [];
  const eg = offers.filter((o) => String(o.country_code ?? "").toLowerCase() === COUNTRY);
  if (!eg.length) return null;
  return eg.find((o) => String(o.business_model ?? "").toLowerCase() === "noon") ?? eg[0];
};

const statusFor = (qty) => (qty == null ? null : qty <= 0 ? "sold_out" : qty === 1 ? "low_stock" : "in_stock");

/** @returns {Record<string, { noon: { price: number|null, sizes: Record<string,string> } }>|null} */
async function fetchNoon() {
  const rawCreds = (process.env.NOON_CREDENTIALS_JSON || "").trim();
  if (!rawCreds) {
    console.log("[noon][skip] NOON_CREDENTIALS_JSON not set.");
    return null;
  }
  try {
    const cookie = await noonLogin(parseNoonCreds(rawCreds));

    // Diagnostic only (best-effort): not required for price/stock.
    try {
      const wh = await noonPost(cookie, "/warehouse-platform/v1/warehouses/list", {});
      console.log("[noon] /warehouse-platform/v1/warehouses/list:\n" + JSON.stringify(wh, null, 2));
    } catch (error) {
      console.warn("[noon] warehouse list failed: " + error.message);
    }

    const ids = Object.keys(marketplace.noon.skus);
    const skus = [...new Set(ids.flatMap((id) => Object.values(noonSkusFor(id))))];
    console.log(`[noon] logged in. Reading offers for ${skus.length} SKU(s).`);

    const offerBySku = new Map();
    for (const sku of skus) {
      try {
        const offer = await noonGet(cookie, `/offer/v1/product/${encodeURIComponent(sku)}`);
        console.log(`[noon] /offer/v1/product/${sku}:\n` + JSON.stringify(offer, null, 2));
        offerBySku.set(sku, offer);
      } catch (error) {
        console.warn(`[noon] offer read failed for ${sku}: ${error.message}`);
      }
    }

    const out = {};
    for (const id of ids) {
      const sizes = {};
      let price = null;
      let qty = null;
      for (const sku of Object.values(noonSkusFor(id))) {
        const offer = pickEgOffer(offerBySku.get(sku));
        if (!offer) continue;
        if (price == null && offer.price?.amount != null) price = Number(offer.price.amount);
        const net = Number(offer.active_net_stock ?? 0);
        const live = offer.live_status !== false && offer.is_active !== false;
        qty = live ? net : 0;
      }
      const status = statusFor(qty);
      if (status) for (const s of SIZES) sizes[s] = status;
      out[id] = { noon: { price, sizes } };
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

const summarizeAmazon = (it) => ({
  asin: it?.asin,
  title: it?.title,
  price: it?.price,
  currency: it?.currency,
  availability: it?.availability,
  availability_text: it?.availability_text,
  size: it?.categories?.size ?? it?.categories?.Size ?? null,
  variantAsins: it?.variantAsins,
});

async function amazonRun(token, domain, asins) {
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
  return items;
}

/** @returns {Record<string, { amazon: { price: number|null, sizes: Record<string,string> } }>|null} */
async function fetchAmazon() {
  const token = (process.env.APIFY_TOKEN || "").trim();
  if (!token) {
    console.log("[amazon][skip] APIFY_TOKEN not set.");
    return null;
  }
  const domain = marketplace.amazon.domain ?? "www.amazon.eg";
  const parentAsins = [...new Set(Object.values(marketplace.amazon.asins))];
  if (!parentAsins.length) return null;

  try {
    const parents = await amazonRun(token, domain, parentAsins);
    console.log(`[amazon] parent items (${parents.length}):\n` + JSON.stringify(parents.map(summarizeAmazon), null, 2));

    const childAsins = [
      ...new Set(parents.flatMap((it) => (Array.isArray(it?.variantAsins) ? it.variantAsins : []))),
    ].filter((a) => a && !parentAsins.includes(a));
    if (childAsins.length) {
      const children = await amazonRun(token, domain, childAsins);
      console.log(`[amazon] child items (${children.length}):\n` + JSON.stringify(children.map(summarizeAmazon), null, 2));
    } else {
      console.log("[amazon] actor surfaced no variantAsins; per-size not available this way.");
    }

    const byAsin = new Map();
    for (const it of parents) if (it?.asin) byAsin.set(String(it.asin).toUpperCase(), it);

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

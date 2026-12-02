#!/usr/bin/env node
/**
 * Pull live stock + price from the noon Partner API (read-only) and write a
 * small public JSON the storefront fetches in the browser.
 *
 * Read-only calls:
 *   POST /v1/stock-list                 (needs the Stock / warehouse viewer scope)
 *   POST /pricing/v1/pricing/get        (needs the Pricing viewer scope)
 *
 * Secrets (never committed; set as GitHub Actions secrets):
 *   NOON_CREDENTIALS_JSON   the downloaded service-account .json, as a string
 *   NOON_WAREHOUSE_CODE     the FBPI warehouse code
 *
 * Output: public/live-stock.json  (published to the `data` branch by CI)
 *
 * The first run is a smoke test: the raw noon responses are printed so the
 * mapping can be confirmed against the real payload shape.
 */

import { createSign } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const BASE = "https://noon-api-gateway.noon.partners";
const UA = "GYFashionSync/1.0";
const SIZES = ["1", "2", "3", "4"];

const root = new URL("..", import.meta.url);
const readText = (p) => readFileSync(new URL(p, root), "utf8");

// ---------------------------------------------------------------------------
// Credentials
// ---------------------------------------------------------------------------

const rawCreds = (process.env.NOON_CREDENTIALS_JSON || "").trim();
const warehouse = (process.env.NOON_WAREHOUSE_CODE || "").trim();

if (!rawCreds || !warehouse) {
  console.log("[skip] NOON_CREDENTIALS_JSON and/or NOON_WAREHOUSE_CODE is not set.");
  console.log("[skip] Add them as GitHub Actions secrets, then re-run. Nothing written.");
  process.exit(0);
}

function parseCreds(raw) {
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

  console.log("[creds] top-level keys:", Object.keys(json).join(", "));
  if (!private_key || !key_id || !project_code) {
    throw new Error("Could not find private_key / key_id / project_code in the credential JSON.");
  }
  return { private_key, key_id, project_code };
}

// ---------------------------------------------------------------------------
// Auth: RS256 JWT -> session cookie
// ---------------------------------------------------------------------------

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

function signJwt(creds) {
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    sub: creds.key_id,
    iat: Math.floor(Date.now() / 1000),
    jti: crypto.randomUUID(),
  };
  const input = `${b64url(header)}.${b64url(payload)}`;
  const signer = createSign("RSA-SHA256");
  signer.update(input);
  return `${input}.${signer.sign(creds.private_key, "base64url")}`;
}

async function login(creds) {
  const res = await fetch(`${BASE}/identity/public/v1/api/login`, {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/json" },
    body: JSON.stringify({ token: signJwt(creds), default_project_code: creds.project_code }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`login ${res.status}: ${text}`);
  const cookies = res.headers.getSetCookie?.() ?? [];
  const cookie = cookies.map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error(`login: no session cookie returned. body: ${text}`);
  return cookie;
}

async function noonPost(cookie, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} ${res.status}: ${text}`);
  return JSON.parse(text);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const itemsOf = (res) => (Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : []);
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const statusFor = (qty) =>
  qty == null ? null : qty <= 0 ? "sold_out" : qty === 1 ? "low_stock" : "in_stock";

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const marketplace = JSON.parse(readText("src/data/marketplace.json"));
const colourIds = Object.keys(marketplace.noon.skus);

// A colour maps either to one SKU ("ZE19...") or to per-size SKUs ({ "1": ... }).
const skusFor = (id) => {
  const value = marketplace.noon.skus[id];
  return typeof value === "string" ? { all: value } : value;
};

const allSkus = new Set();
for (const id of colourIds) for (const sku of Object.values(skusFor(id))) allSkus.add(sku);
const skuList = [...allSkus];

try {
  const creds = parseCreds(rawCreds);
  const cookie = await login(creds);
  console.log(`[noon] logged in. Querying ${skuList.length} SKU(s) at warehouse ${warehouse}.`);

  const stockRaw = await noonPost(cookie, "/v1/stock-list", {
    items: skuList.map((partner_sku) => ({ warehouse_code: warehouse, partner_sku })),
  });
  console.log("[noon] /v1/stock-list response:\n" + JSON.stringify(stockRaw, null, 2));

  let priceRaw = null;
  try {
    priceRaw = await noonPost(cookie, "/pricing/v1/pricing/get", {
      items: skuList.map((partner_sku) => ({ partner_sku, country_code: "eg" })),
    });
    console.log("[noon] /pricing/v1/pricing/get response:\n" + JSON.stringify(priceRaw, null, 2));
  } catch (error) {
    console.warn("[noon] price read failed (Pricing scope missing?): " + error.message);
  }

  const stockBySku = new Map();
  for (const item of itemsOf(stockRaw)) {
    const sku = item.partner_sku ?? item.sku;
    const qty = num(item.qty ?? item.quantity ?? item.available_qty ?? item.available ?? item.stock);
    if (sku) stockBySku.set(sku, qty);
  }

  const priceBySku = new Map();
  for (const item of itemsOf(priceRaw)) {
    const sku = item.partner_sku ?? item.sku;
    const price = num(item.price);
    if (sku && price != null) priceBySku.set(sku, price);
  }

  const products = {};
  for (const id of colourIds) {
    const mapping = skusFor(id);
    const sizes = {};
    let price = null;

    if (mapping.all) {
      const sku = mapping.all;
      const status = statusFor(stockBySku.get(sku));
      if (status) for (const size of SIZES) sizes[size] = status;
      price = priceBySku.get(sku) ?? null;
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

    products[id] = { price, noon: { sizes } };
  }

  const out = {
    generated_at: new Date().toISOString(),
    source: "noon",
    currency: "EGP",
    products,
  };

  mkdirSync(new URL("public/", root), { recursive: true });
  writeFileSync(new URL("public/live-stock.json", root), JSON.stringify(out, null, 2) + "\n");
  console.log("[done] wrote public/live-stock.json");
} catch (error) {
  console.error("[error] " + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
}

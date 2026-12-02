/**
 * noon Partner API client (Cloudflare Worker / Web Crypto).
 *
 * Auth: sign an RS256 JWT with the service-account key, exchange it for a
 * session cookie, then send that cookie on every call. `User-Agent` is required
 * on every request. The cookie is cached per isolate and refreshed on 401.
 *
 * Docs: https://noon-docs.noonpartners.dev
 */

export type NoonCreds = {
	private_key: string; // PEM
	key_id: string;
	project_code: string;
};

const BASE = "https://noon-api-gateway.noon.partners";
const UA = "GYFashionSync/1.0";

function b64url(input: string | ArrayBuffer): string {
	const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
	let bin = "";
	for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
	return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToDer(pem: string): ArrayBuffer {
	const b64 = pem
		.replace(/-----BEGIN [^-]+-----/g, "")
		.replace(/-----END [^-]+-----/g, "")
		.replace(/\s+/g, "");
	const bin = atob(b64);
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out.buffer;
}

async function signJwt(creds: NoonCreds): Promise<string> {
	const header = { alg: "RS256", typ: "JWT" };
	const payload = {
		sub: creds.key_id,
		iat: Math.floor(Date.now() / 1000), // unix seconds, no offset
		jti: crypto.randomUUID(),
	};
	const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
	const key = await crypto.subtle.importKey(
		"pkcs8",
		pemToDer(creds.private_key),
		{ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(input));
	return `${input}.${b64url(sig)}`;
}

let cached: { cookie: string; at: number } | null = null;

export async function noonLogin(creds: NoonCreds): Promise<string> {
	if (cached && Date.now() - cached.at < 20 * 60 * 1000) return cached.cookie;
	const token = await signJwt(creds);
	const res = await fetch(`${BASE}/identity/public/v1/api/login`, {
		method: "POST",
		headers: { "User-Agent": UA, "Content-Type": "application/json" },
		body: JSON.stringify({ token, default_project_code: creds.project_code }),
	});
	if (!res.ok) throw new Error(`noon login ${res.status}: ${await res.text()}`);

	const headers = res.headers as Headers & { getSetCookie?: () => string[] };
	const setCookies = headers.getSetCookie?.() ?? [headers.get("set-cookie") ?? ""].filter(Boolean);
	const cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
	if (!cookie) throw new Error("noon login: no session cookie in response");

	cached = { cookie, at: Date.now() };
	return cookie;
}

async function post<T>(creds: NoonCreds, path: string, body: unknown, retry = true): Promise<T> {
	const cookie = await noonLogin(creds);
	const res = await fetch(`${BASE}${path}`, {
		method: "POST",
		headers: { "User-Agent": UA, "Content-Type": "application/json", Cookie: cookie },
		body: JSON.stringify(body),
	});
	if (res.status === 401 && retry) {
		cached = null;
		return post<T>(creds, path, body, false);
	}
	const text = await res.text();
	if (!res.ok) throw new Error(`noon ${path} ${res.status}: ${text}`);
	return JSON.parse(text) as T;
}

type Status = { status_id: number; status_code: string; message?: string };

function firstError(items: Array<{ status?: Status; partner_sku?: string }>): string | null {
	for (const item of items) {
		if (item.status && item.status.status_code !== "OK") {
			return `${item.partner_sku ?? "?"}: ${item.status.status_code} ${item.status.message ?? ""}`.trim();
		}
	}
	return null;
}

export async function updateStock(
	creds: NoonCreds,
	warehouse_code: string,
	items: Array<{ partner_sku: string; qty: number }>,
): Promise<void> {
	const res = await post<{ items: Array<{ partner_sku: string; status: Status }> }>(
		creds,
		"/stock/v1/stock-update",
		{ items: items.map((i) => ({ warehouse_code, ...i })) },
	);
	const err = firstError(res.items ?? []);
	if (err) throw new Error(`noon UpdateStock item failed — ${err}`);
}

export async function upsertPricing(
	creds: NoonCreds,
	items: Array<{ partner_sku: string; price: number; is_active?: boolean; country_code?: string }>,
): Promise<void> {
	const res = await post<{ items: Array<{ partner_sku: string; status: Status }> }>(
		creds,
		"/pricing/v1/pricing/upsert",
		{ items: items.map((i) => ({ country_code: "eg", is_active: true, ...i })) },
	);
	const err = firstError(res.items ?? []);
	if (err) throw new Error(`noon BatchUpsertPricing item failed — ${err}`);
}

export async function getStock(
	creds: NoonCreds,
	warehouse_code: string,
	skus: string[],
): Promise<Array<{ partner_sku: string; qty: number | null }>> {
	return post(creds, "/v1/stock-list", {
		items: skus.map((partner_sku) => ({ warehouse_code, partner_sku })),
	}) as Promise<Array<{ partner_sku: string; qty: number | null }>>;
}

export async function getPricing(
	creds: NoonCreds,
	skus: string[],
): Promise<Array<{ partner_sku: string; price: number | null; is_active: boolean | null }>> {
	const res = await post<{
		items: Array<{ partner_sku: string; price: number | null; is_active: boolean | null; status: Status }>;
	}>(creds, "/pricing/v1/pricing/get", {
		items: skus.map((partner_sku) => ({ partner_sku, country_code: "eg" })),
	});
	return res.items ?? [];
}
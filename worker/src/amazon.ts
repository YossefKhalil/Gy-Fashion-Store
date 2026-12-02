/**
 * Amazon Selling Partner API client (Cloudflare Worker).
 *
 * LWA token -> x-amz-access-token header. Egypt lives on the EU endpoint.
 * Stock and price are both `patchListingsItem` with `op: "merge"`:
 *   - stock: /attributes/fulfillment_availability  { quantity }
 *   - price: /attributes/purchasable_offer          { our_price }
 *
 * Docs: https://developer-docs.amazon.com/sp-api/
 */

export type AmazonEnv = {
	AMAZON_CLIENT_ID: string;
	AMAZON_CLIENT_SECRET: string;
	AMAZON_REFRESH_TOKEN: string;
	AMAZON_SELLER_ID: string;
	AMAZON_MARKETPLACE_ID: string; // amazon.eg = ARBP9OOSHTCHU
};

const EU = "https://sellingpartnerapi-eu.amazon.com";
const LWA = "https://api.amazon.com/auth/o2/token";
const UA = "GYFashionSync/1.0 (Language=TypeScript; Platform=Cloudflare)";

let token: { value: string; exp: number } | null = null;

export async function lwaToken(env: AmazonEnv): Promise<string> {
	if (token && Date.now() < token.exp) return token.value;
	const body = new URLSearchParams({
		grant_type: "refresh_token",
		refresh_token: env.AMAZON_REFRESH_TOKEN,
		client_id: env.AMAZON_CLIENT_ID,
		client_secret: env.AMAZON_CLIENT_SECRET,
	});
	const res = await fetch(LWA, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
		body,
	});
	const text = await res.text();
	if (!res.ok) throw new Error(`LWA ${res.status}: ${text}`);
	const json = JSON.parse(text) as { access_token: string; expires_in: number };
	token = { value: json.access_token, exp: Date.now() + Math.max(60, json.expires_in - 600) * 1000 };
	return token.value;
}

async function sp<T>(env: AmazonEnv, method: string, path: string, payload?: unknown): Promise<T> {
	const headers: Record<string, string> = {
		"x-amz-access-token": await lwaToken(env),
		"user-agent": UA,
	};
	if (payload !== undefined) headers["content-type"] = "application/json";
	const res = await fetch(`${EU}${path}`, {
		method,
		headers,
		body: payload === undefined ? undefined : JSON.stringify(payload),
	});
	const text = await res.text();
	if (!res.ok) throw new Error(`SP-API ${method} ${path} ${res.status}: ${text}`);
	return (text ? JSON.parse(text) : {}) as T;
}

function listingPath(env: AmazonEnv, sku: string): string {
	const seller = encodeURIComponent(env.AMAZON_SELLER_ID);
	const s = encodeURIComponent(sku);
	return `/listings/2021-08-01/items/${seller}/${s}?marketplaceIds=${env.AMAZON_MARKETPLACE_ID}`;
}

type Submission = {
	sku: string;
	status: "ACCEPTED" | "INVALID" | "VALID";
	submissionId: string;
	issues?: Array<{ code: string; message: string; severity: string; attributeNames?: string[] }>;
};

function assertAccepted(res: Submission): void {
	const errors = (res.issues ?? []).filter((i) => i.severity === "ERROR");
	if (res.status === "INVALID" || errors.length) {
		throw new Error(
			`Amazon rejected ${res.sku}: ${errors.map((e) => `${e.code} ${e.message}`).join("; ") || res.status}`,
		);
	}
}

export async function patchStock(env: AmazonEnv, sku: string, quantity: number): Promise<Submission> {
	const res = await sp<Submission>(env, "PATCH", listingPath(env, sku), {
		productType: "PRODUCT",
		patches: [
			{
				op: "merge",
				path: "/attributes/fulfillment_availability",
				value: [{ fulfillment_channel_code: "DEFAULT", quantity }],
			},
		],
	});
	assertAccepted(res);
	return res;
}

export async function patchPrice(
	env: AmazonEnv,
	sku: string,
	price: number,
	currency = "EGP",
): Promise<Submission> {
	const res = await sp<Submission>(env, "PATCH", listingPath(env, sku), {
		productType: "PRODUCT",
		patches: [
			{
				op: "merge",
				path: "/attributes/purchasable_offer",
				value: [
					{
						currency,
						audience: "ALL",
						marketplace_id: env.AMAZON_MARKETPLACE_ID,
						our_price: [{ schedule: [{ value_with_tax: price }] }],
					},
				],
			},
		],
	});
	assertAccepted(res);
	return res;
}

export async function getListing(env: AmazonEnv, sku: string): Promise<unknown> {
	return sp(env, "GET", `${listingPath(env, sku)}&includedData=summaries,attributes,issues`);
}

/** One-time: confirm the Egypt marketplace id and the seller id. */
export async function getMarketplaceParticipations(env: AmazonEnv): Promise<unknown> {
	return sp(env, "GET", "/sellers/v1/marketplaceParticipations");
}

/** Notification-only orders. No fulfilment. */
export async function listOrders(env: AmazonEnv, createdAfter: string): Promise<unknown> {
	return sp(
		env,
		"GET",
		`/orders/v0/orders?MarketplaceIds=${env.AMAZON_MARKETPLACE_ID}&CreatedAfter=${encodeURIComponent(createdAfter)}`,
	);
}
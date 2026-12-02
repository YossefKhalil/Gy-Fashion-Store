/**
 * GY Fashion — sync engine (Cloudflare Worker, cron).
 *
 * Claims due rows from `sync_jobs`, resolves the target quantity/price from
 * Supabase (so the priority mirror stays in one place), calls noon or Amazon,
 * and writes the result back to `variant_channels`.
 *
 * Required secrets:
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *   NOON_CREDENTIALS_JSON (the .json key file, as a string), NOON_WAREHOUSE_CODE
 *   AMAZON_CLIENT_ID, AMAZON_CLIENT_SECRET, AMAZON_REFRESH_TOKEN,
 *   AMAZON_SELLER_ID
 * Vars:
 *   AMAZON_MARKETPLACE_ID (default ARBP9OOSHTCHU for amazon.eg)
 */

import { updateStock, upsertPricing, type NoonCreds } from "./noon";
import { patchStock, patchPrice, type AmazonEnv } from "./amazon";

export interface Env extends AmazonEnv {
	SUPABASE_URL: string;
	SUPABASE_SERVICE_ROLE_KEY: string;
	NOON_CREDENTIALS_JSON: string;
	NOON_WAREHOUSE_CODE: string;
}

type Job = {
	id: number;
	kind: "stock" | "price" | "content" | "panic";
	variant_id: string | null;
	channel_code: "noon" | "amazon" | null;
	payload: Record<string, unknown>;
	attempts: number;
	max_attempts: number;
};

const now = () => new Date().toISOString();
const backoffSeconds = (attempts: number) => Math.min(300, 15 * 2 ** Math.max(0, attempts - 1));

async function sb<T>(env: Env, path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
		...init,
		headers: {
			apikey: env.SUPABASE_SERVICE_ROLE_KEY,
			Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
			"Content-Type": "application/json",
			Prefer: "return=representation",
			...(init?.headers ?? {}),
		},
	});
	const text = await res.text();
	if (!res.ok) throw new Error(`Supabase ${path} ${res.status}: ${text}`);
	return (text ? JSON.parse(text) : null) as T;
}

function noonCreds(env: Env): NoonCreds {
	return JSON.parse(env.NOON_CREDENTIALS_JSON) as NoonCreds;
}

async function resolveTarget(env: Env, job: Job) {
	if (!job.variant_id || !job.channel_code) throw new Error("job has no variant/channel");
	const [quantities, mapping, variants] = await Promise.all([
		sb<Array<{ noon_qty: number; amazon_qty: number }>>(
			env,
			`channel_quantities?select=noon_qty,amazon_qty&variant_id=eq.${job.variant_id}`,
		),
		sb<Array<{ external_sku: string | null }>>(
			env,
			`variant_channels?select=external_sku&variant_id=eq.${job.variant_id}&channel_code=eq.${job.channel_code}`,
		),
		sb<Array<{ price: number; noon_price: number | null; amazon_price: number | null }>>(
			env,
			`variants?select=price,noon_price,amazon_price&id=eq.${job.variant_id}`,
		),
	]);
	const row = quantities[0];
	const variantRow = variants[0];
	const external_sku = mapping[0]?.external_sku?.trim() || null;
	if (!external_sku) throw new Error(`external_sku is empty for ${job.channel_code} — map it in variant_channels`);
	if (!row) throw new Error("variant is not a stock owner (no channel_quantities row)");
	const channelPrice = job.channel_code === "noon" ? variantRow?.noon_price : variantRow?.amazon_price;
	return {
		external_sku,
		price: Number(channelPrice ?? variantRow?.price ?? 0),
		quantity: job.channel_code === "noon" ? row.noon_qty : row.amazon_qty,
	};
}

async function dispatch(env: Env, job: Job, target: Awaited<ReturnType<typeof resolveTarget>>) {
	if (job.kind === "stock" || job.kind === "panic") {
		const qty = job.kind === "panic" ? 0 : target.quantity;
		if (job.channel_code === "noon") {
			await updateStock(noonCreds(env), env.NOON_WAREHOUSE_CODE, [
				{ partner_sku: target.external_sku, qty },
			]);
		} else {
			await patchStock(env, target.external_sku, qty);
		}
		return { remote_qty: qty };
	}
	if (job.kind === "price") {
		if (job.channel_code === "noon") {
			await upsertPricing(noonCreds(env), [{ partner_sku: target.external_sku, price: target.price }]);
		} else {
			await patchPrice(env, target.external_sku, target.price);
		}
		return { remote_qty: null };
	}
	return { remote_qty: null };
}

async function runOne(env: Env, job: Job) {
	await sb(env, `sync_jobs?id=eq.${job.id}`, {
		method: "PATCH",
		body: JSON.stringify({ status: "running", updated_at: now() }),
	});

	const target = await resolveTarget(env, job);
	try {
		const result = await dispatch(env, job, target);
		const patch: Record<string, unknown> = {
			sync_state: "synced",
			last_synced_at: now(),
			last_error: null,
		};
		if (result.remote_qty !== null) patch.remote_qty = result.remote_qty;
		await sb(env, `variant_channels?variant_id=eq.${job.variant_id}&channel_code=eq.${job.channel_code}`, {
			method: "PATCH",
			body: JSON.stringify(patch),
		});
		await sb(env, `sync_jobs?id=eq.${job.id}`, {
			method: "PATCH",
			body: JSON.stringify({ status: "done", updated_at: now(), last_error: null }),
		});
		return true;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		const attempts = job.attempts + 1;
		const dead = attempts >= job.max_attempts;
		const runAfter = new Date(Date.now() + backoffSeconds(attempts) * 1000).toISOString();
		await sb(env, `sync_jobs?id=eq.${job.id}`, {
			method: "PATCH",
			body: JSON.stringify({
				status: dead ? "dead" : "queued",
				attempts,
				run_after: runAfter,
				last_error: message.slice(0, 900),
				updated_at: now(),
			}),
		});
		await sb(env, `variant_channels?variant_id=eq.${job.variant_id}&channel_code=eq.${job.channel_code}`, {
			method: "PATCH",
			body: JSON.stringify({ sync_state: "error", last_error: message.slice(0, 900) }),
		});
		return false;
	}
}

export async function runSync(env: Env): Promise<{ processed: number; failed: number }> {
	const settings = await sb<Array<{ sync_enabled: boolean; panic: boolean }>>(
		env,
		"settings?select=sync_enabled,panic&singleton=eq.true",
	);
	if (!settings[0]?.sync_enabled) return { processed: 0, failed: 0 };

	const due = encodeURIComponent(now());
	const jobs = await sb<Job[]>(
		env,
		`sync_jobs?select=id,kind,variant_id,channel_code,payload,attempts,max_attempts&status=eq.queued&run_after=lte.${due}&order=id.asc&limit=20`,
	);
	if (!jobs.length) return { processed: 0, failed: 0 };

	let processed = 0;
	let failed = 0;
	for (const job of jobs) {
		const ok = await runOne(env, job);
		if (ok) processed++;
		else failed++;
	}
	return { processed, failed };
}

export default {
	async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
		ctx.waitUntil(
			runSync(env).then(async ({ processed, failed }) => {
				await sb(env, "sync_runs", {
					method: "POST",
					body: JSON.stringify({
						finished_at: now(),
						status: failed ? "partial" : "done",
						jobs_processed: processed,
						jobs_failed: failed,
						summary: { source: "cron" },
					}),
				}).catch(() => {});
			}),
		);
	},

	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/run" && request.method === "POST") {
			const result = await runSync(env);
			return Response.json(result);
		}
		return Response.json({ ok: true, worker: "gy-fashion-sync" });
	},
};
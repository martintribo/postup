import { and, eq, lt, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { paidCache, paidSpend } from '$lib/server/db/schema';
import type { PaidProvider, PaidStore, SpendResult } from '$lib/server/paid';

const SLOT = 'refresh:slot';

function pgCode(err: unknown): string | undefined {
	const seen = new Set<unknown>();
	let cur: unknown = err;
	while (cur && typeof cur === 'object' && !seen.has(cur)) {
		seen.add(cur);
		const row = cur as { code?: string; cause?: unknown };
		if (typeof row.code === 'string' && /^[0-9A-Z]{5}$/.test(row.code)) return row.code;
		cur = row.cause;
	}
	return undefined;
}

function isClosed(err: unknown): boolean {
	const code = pgCode(err);
	return code === '42P01' || code === '42703' || code === '3D000';
}

function warnClosed(op: string, err: unknown) {
	const code = pgCode(err);
	const msg = err instanceof Error ? err.message.replace(/\s+/g, ' ').slice(0, 180) : '';
	console.warn(`paid: ${op} failed closed (${code ?? 'unknown'})${msg ? `: ${msg}` : ''}`);
}

export function paidDbStore(): PaidStore {
	return {
		async get(key, now, ttlMs) {
			try {
				const [row] = await db.select().from(paidCache).where(eq(paidCache.key, key)).limit(1);
				if (!row || now - row.fetchedAt.getTime() > ttlMs) return { ok: true, value: null };
				return { ok: true, value: row.payload };
			} catch (err) {
				if (isClosed(err)) {
					warnClosed('cache read', err);
					return { ok: false, value: null };
				}
				warnClosed('cache read', err);
				return { ok: false, value: null };
			}
		},
		async put(key, payload, now) {
			try {
				await db
					.insert(paidCache)
					.values({ key, payload, fetchedAt: new Date(now) })
					.onConflictDoUpdate({
						target: paidCache.key,
						set: { payload, fetchedAt: new Date(now) }
					});
			} catch (err) {
				warnClosed('cache write', err);
			}
		},
		async take(provider: PaidProvider, day: string, cap: number): Promise<SpendResult> {
			if (cap <= 0) return 'cap';
			try {
				const rows = await db
					.insert(paidSpend)
					.values({ provider, day, n: 1 })
					.onConflictDoUpdate({
						target: [paidSpend.provider, paidSpend.day],
						set: { n: sql`${paidSpend.n} + 1` },
						setWhere: sql`${paidSpend.n} < ${cap}`
					})
					.returning();
				return rows.length > 0 ? 'ok' : 'cap';
			} catch (err) {
				warnClosed('spend', err);
				return 'closed';
			}
		},
		async claimRefresh(now, gapMs) {
			const at = new Date(now);
			try {
				const updated = await db
					.update(paidCache)
					.set({ fetchedAt: at, payload: { slot: true } })
					.where(and(eq(paidCache.key, SLOT), lt(paidCache.fetchedAt, new Date(now - gapMs))))
					.returning();
				if (updated.length > 0) return 'go';
				const [existing] = await db.select({ key: paidCache.key }).from(paidCache).where(eq(paidCache.key, SLOT)).limit(1);
				if (existing) return 'busy';
				try {
					await db.insert(paidCache).values({ key: SLOT, payload: { slot: true }, fetchedAt: at });
					return 'go';
				} catch (err) {
					if (pgCode(err) === '23505') return 'busy';
					warnClosed('refresh slot', err);
					return 'closed';
				}
			} catch (err) {
				warnClosed('refresh slot', err);
				return 'closed';
			}
		}
	};
}

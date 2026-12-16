import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { PasteRateLimit, type RateLimitBinding } from "@/infrastructure/services/paste-rate-limit";

describe("paste rate limit service", () => {
	it("checks IP and unlock limits with their namespaced keys", async () => {
		const ipLimit = vi.fn<RateLimitBinding["limit"]>(async ({ key }) => ({
			success: key !== "unlock:192.0.2.1",
		}));
		const unlockLimit = vi.fn<RateLimitBinding["limit"]>(async ({ key }) => ({
			success: key !== "paste:blocked-paste",
		}));
		const layer = PasteRateLimit.layer({
			ip: { limit: ipLimit },
			unlock: { limit: unlockLimit },
		});
		const result = await Effect.runPromise(
			Effect.gen(function* () {
				const rateLimit = yield* PasteRateLimit;
				return {
					allowedIp: yield* rateLimit.checkIp("create", "192.0.2.1"),
					blockedIp: yield* rateLimit.checkIp("unlock", "192.0.2.1"),
					allowedUnlock: yield* rateLimit.checkUnlock("open-paste"),
					blockedUnlock: yield* rateLimit.checkUnlock("blocked-paste"),
				};
			}).pipe(Effect.provide(layer)),
		);

		expect(result).toEqual({
			allowedIp: true,
			blockedIp: false,
			allowedUnlock: true,
			blockedUnlock: false,
		});
		expect(ipLimit.mock.calls).toEqual([
			[{ key: "create:192.0.2.1" }],
			[{ key: "unlock:192.0.2.1" }],
		]);
		expect(unlockLimit.mock.calls).toEqual([
			[{ key: "paste:open-paste" }],
			[{ key: "paste:blocked-paste" }],
		]);
	});

	it("allows requests without bindings and maps binding failures to typed errors", async () => {
		const allowed = await Effect.runPromise(
			Effect.gen(function* () {
				const rateLimit = yield* PasteRateLimit;
				return {
					ip: yield* rateLimit.checkIp("create", "127.0.0.1"),
					unlock: yield* rateLimit.checkUnlock("paste-id"),
				};
			}).pipe(Effect.provide(PasteRateLimit.layer({}))),
		);
		expect(allowed).toEqual({ ip: true, unlock: true });

		const failing = PasteRateLimit.layer({
			ip: {
				limit: async () => {
					throw new Error("rate limiter unavailable");
				},
			},
			unlock: {
				limit: async () => {
					throw new Error("rate limiter unavailable");
				},
			},
		});
		const errors = await Effect.runPromise(
			Effect.gen(function* () {
				const rateLimit = yield* PasteRateLimit;
				const ip = yield* rateLimit.checkIp("create", "127.0.0.1").pipe(Effect.flip);
				const unlock = yield* rateLimit.checkUnlock("paste-id").pipe(Effect.flip);
				return { ip, unlock };
			}).pipe(Effect.provide(failing)),
		);

		expect(errors.ip).toMatchObject({
			_tag: "PasteStorageError",
			message: "Could not check IP rate limit.",
			operation: "ip-rate-limit",
		});
		expect(errors.unlock).toMatchObject({
			_tag: "PasteStorageError",
			message: "Could not check paste unlock limit.",
			operation: "unlock-rate-limit",
		});
	});
});

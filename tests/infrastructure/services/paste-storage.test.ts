import { Effect, Layer } from "effect";
import { describe, expect, it, vi } from "vitest";
import type { StoredPaste } from "@/infrastructure/schemas/paste";
import {
	PasteRateLimit,
	type PasteRateLimitContract,
} from "@/infrastructure/services/paste-rate-limit";
import {
	PasteStorageService,
	type KeyValueStoreBinding,
} from "@/infrastructure/services/paste-storage";

interface MemoryStore extends KeyValueStoreBinding {
	readonly entries: Map<string, string>;
	readonly puts: Array<{ key: string; value: string; expirationTtl: number }>;
}

const makeStore = (initial: Record<string, string> = {}): MemoryStore => {
	const entries = new Map(Object.entries(initial));
	const puts: MemoryStore["puts"] = [];
	return {
		entries,
		puts,
		get: async (key) => entries.get(key) ?? null,
		put: async (key, value, options) => {
			entries.set(key, value);
			puts.push({ key, value, expirationTtl: options.expirationTtl });
		},
		delete: async (key) => {
			entries.delete(key);
		},
	};
};

const makeLayer = (
	store: KeyValueStoreBinding,
	checkUnlock: PasteRateLimitContract["checkUnlock"] = () => Effect.succeed(true),
) =>
	PasteStorageService.layer(store).pipe(
		Layer.provide(
			Layer.succeed(
				PasteRateLimit,
				PasteRateLimit.of({
					checkIp: () => Effect.succeed(true),
					checkUnlock,
				}),
			),
		),
	);

const validStoredPaste: StoredPaste = {
	id: "existing-paste",
	content: "stored content",
	language: "text",
	detectedLanguage: "text",
	createdAt: "2026-01-01T00:00:00.000Z",
	expiresAt: "2099-01-01T00:00:00.000Z",
};

describe("paste storage service", () => {
	it("creates, reads, and unlocks a password-protected paste through the layer", async () => {
		const store = makeStore();
		const checkUnlock = vi.fn<PasteRateLimitContract["checkUnlock"]>(() =>
			Effect.succeed(true),
		);
		const password = "cobalt-forest-ember";
		const result = await Effect.runPromise(
			Effect.gen(function* () {
				const storage = yield* PasteStorageService;
				const created = yield* storage.create(
					{
						content: "private content",
						language: "typescript",
						detectedLanguage: "typescript",
						title: "  Example  ",
						expiresIn: "1h",
						password,
					},
					"https://paste.example.test",
				);
				const stored = yield* storage.getById(created.id);
				const wrong = yield* storage.unlock({ id: created.id, password: "wrong-password" });
				const correct = yield* storage.unlock({ id: created.id, password });
				return { created, stored, wrong, correct };
			}).pipe(Effect.provide(makeLayer(store, checkUnlock))),
		);

		expect(result.created.url).toBe(`https://paste.example.test/p/${result.created.id}`);
		expect(result.created.expiresAt).toBe(result.stored.expiresAt);
		expect(result.stored.title).toBe("Example");
		expect(result.stored.detectedLanguage).toBe("typescript");
		expect(result.stored.passwordVerifier).toBeDefined();
		expect(store.puts).toHaveLength(1);
		expect(store.puts[0]).toMatchObject({
			key: `paste:${result.created.id}`,
			expirationTtl: 60 * 60,
		});
		expect(result.wrong).toEqual({ status: "invalid" });
		expect(result.correct).toMatchObject({
			status: "unlocked",
			paste: { content: "private content", title: "Example" },
		});
		expect(result.correct).not.toHaveProperty("paste.passwordVerifier");
		expect(checkUnlock).toHaveBeenCalledTimes(1);
	});

	it("treats missing and expired pastes as not found and skips the unlock limit", async () => {
		const store = makeStore({
			"paste:expired": JSON.stringify({
				...validStoredPaste,
				id: "expired",
				expiresAt: "2000-01-01T00:00:00.000Z",
			}),
		});
		const checkUnlock = vi.fn<PasteRateLimitContract["checkUnlock"]>(() =>
			Effect.succeed(true),
		);
		const result = await Effect.runPromise(
			Effect.gen(function* () {
				const storage = yield* PasteStorageService;
				const missing = yield* storage.getById("missing").pipe(Effect.flip);
				const expired = yield* storage.getById("expired").pipe(Effect.flip);
				const unlockMissing = yield* storage.unlock({
					id: "missing",
					password: "cobalt-forest-ember",
				});
				return { missing, expired, unlockMissing };
			}).pipe(Effect.provide(makeLayer(store, checkUnlock))),
		);

		expect(result.missing).toMatchObject({ _tag: "PasteNotFoundError", pasteId: "missing" });
		expect(result.expired).toMatchObject({ _tag: "PasteNotFoundError", pasteId: "expired" });
		expect(result.unlockMissing).toEqual({ status: "invalid" });
		expect(checkUnlock).not.toHaveBeenCalled();
	});

	it("maps store and decode failures to typed storage errors", async () => {
		const corruptStore = makeStore({ "paste:corrupt": "not json" });
		const failingStore = makeStore();
		failingStore.get = async () => {
			throw new Error("KV unavailable");
		};
		failingStore.put = async () => {
			throw new Error("KV write failed");
		};
		const corrupt = await Effect.runPromise(
			Effect.gen(function* () {
				const storage = yield* PasteStorageService;
				return yield* storage.getById("corrupt").pipe(Effect.flip);
			}).pipe(Effect.provide(makeLayer(corruptStore))),
		);
		const readFailure = await Effect.runPromise(
			Effect.gen(function* () {
				const storage = yield* PasteStorageService;
				return yield* storage.getById("existing").pipe(Effect.flip);
			}).pipe(Effect.provide(makeLayer(failingStore))),
		);
		const writeFailure = await Effect.runPromise(
			Effect.gen(function* () {
				const storage = yield* PasteStorageService;
				return yield* storage
					.create({ content: "hello", language: "text" }, "https://paste.example.test")
					.pipe(Effect.flip);
			}).pipe(Effect.provide(makeLayer(failingStore))),
		);

		expect(corrupt).toMatchObject({
			_tag: "PasteStorageError",
			message: "Could not decode the stored paste.",
			operation: "getById",
		});
		expect(readFailure).toMatchObject({
			_tag: "PasteStorageError",
			message: "Could not read paste.",
			operation: "getById",
		});
		expect(writeFailure).toMatchObject({
			_tag: "PasteStorageError",
			message: "Could not save paste.",
			operation: "create",
		});
	});
});

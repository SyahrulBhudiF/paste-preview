import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { makePasteRequestHandler } from "@/apis/paste-http";
import { PasteClient } from "@/features/paste-preview/paste-client";
import { PasteStorageError } from "@/infrastructure/errors/paste";
import { toCreatedPaste } from "@/infrastructure/paste/records";
import type { StoredPaste } from "@/infrastructure/schemas/paste";
import {
	PasteRateLimit,
	type PasteRateLimitContract,
} from "@/infrastructure/services/paste-rate-limit";
import {
	PasteStorageService,
	type PasteStorageServiceContract,
} from "@/infrastructure/services/paste-storage";

const origin = "https://paste.example.test";
const paste: StoredPaste = {
	id: "sample-paste",
	content: "paste contents",
	language: "text",
	detectedLanguage: "text",
	createdAt: "2026-01-01T00:00:00.000Z",
	expiresAt: "2026-01-08T00:00:00.000Z",
};
const password = "cobalt-forest-ember";

beforeEach(() => {
	vi.stubGlobal("location", { origin, pathname: "/" });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

const setup = (options?: { allowIp?: boolean; failCreate?: boolean; failUnlock?: boolean }) => {
	const storage = {
		create: vi.fn<PasteStorageServiceContract["create"]>((_, requestOrigin) =>
			options?.failCreate
				? Effect.fail(
						new PasteStorageError({
							message: "Could not save paste.",
							operation: "create",
						}),
					)
				: Effect.succeed(toCreatedPaste(paste, requestOrigin)),
		),
		getById: vi.fn<PasteStorageServiceContract["getById"]>(() => Effect.succeed(paste)),
		unlock: vi.fn<PasteStorageServiceContract["unlock"]>(() =>
			options?.failUnlock
				? Effect.fail(
						new PasteStorageError({
							message: "Could not unlock paste.",
							operation: "unlock",
						}),
					)
				: Effect.succeed({ status: "invalid" }),
		),
	};
	const rateLimit = {
		checkIp: vi.fn<PasteRateLimitContract["checkIp"]>(() =>
			Effect.succeed(options?.allowIp ?? true),
		),
		checkUnlock: vi.fn<PasteRateLimitContract["checkUnlock"]>(() => Effect.succeed(true)),
	};
	const { handlePasteRequest, dispose } = makePasteRequestHandler(
		Layer.mergeAll(
			Layer.succeed(PasteStorageService, PasteStorageService.of(storage)),
			Layer.succeed(PasteRateLimit, PasteRateLimit.of(rateLimit)),
		),
	);
	onTestFinished(dispose);
	const fetch: typeof globalThis.fetch = (input, init) => {
		const request =
			input instanceof Request ? input : new Request(new URL(String(input), origin), init);
		return handlePasteRequest(request);
	};
	return { fetch, storage, rateLimit };
};

const provideClient = <A, E>(
	effect: Effect.Effect<A, E, PasteClient>,
	fetch: typeof globalThis.fetch,
) =>
	effect.pipe(
		Effect.provideService(FetchHttpClient.Fetch, fetch),
		Effect.provide(PasteClient.layer),
	);

describe("paste client layer", () => {
	it("round-trips create and unlock through the API", async () => {
		const { fetch } = setup();
		const result = await Effect.runPromise(
			provideClient(
				Effect.gen(function* () {
					const client = yield* PasteClient;
					return {
						created: yield* client.create({ content: "hello", language: "text" }),
						unlocked: yield* client.unlock({ id: paste.id, password }),
					};
				}),
				fetch,
			),
		);

		expect(result.created).toEqual({
			id: paste.id,
			url: `${origin}/p/${paste.id}`,
			expiresAt: paste.expiresAt,
		});
		expect(result.unlocked).toEqual({ status: "invalid" });
	});

	it("maps IP rate limit failures to client errors", async () => {
		const { fetch } = setup({ allowIp: false });
		const result = await Effect.runPromise(
			provideClient(
				Effect.gen(function* () {
					const client = yield* PasteClient;
					const create = yield* client
						.create({ content: "hello", language: "text" })
						.pipe(Effect.flip);
					const unlock = yield* client
						.unlock({ id: paste.id, password })
						.pipe(Effect.flip);
					return { create, unlock };
				}),
				fetch,
			),
		);

		expect(result.create).toMatchObject({
			_tag: "PasteClientError",
			message: "Too many save attempts. Please try again shortly.",
			operation: "create",
		});
		expect(result.unlock).toMatchObject({
			_tag: "PasteClientError",
			message: "Too many attempts. Please try again shortly.",
			operation: "unlock",
		});
	});

	it("maps storage failures to operation-specific client errors", async () => {
		const { fetch } = setup({ failCreate: true, failUnlock: true });
		const result = await Effect.runPromise(
			provideClient(
				Effect.gen(function* () {
					const client = yield* PasteClient;
					const create = yield* client
						.create({ content: "hello", language: "text" })
						.pipe(Effect.flip);
					const unlock = yield* client
						.unlock({ id: paste.id, password })
						.pipe(Effect.flip);
					return { create, unlock };
				}),
				fetch,
			),
		);

		expect(result.create).toMatchObject({
			_tag: "PasteClientError",
			message: "Could not save paste.",
			operation: "create",
		});
		expect(result.unlock).toMatchObject({
			_tag: "PasteClientError",
			message: "Could not unlock this paste. Please try again.",
			operation: "unlock",
		});
	});
});

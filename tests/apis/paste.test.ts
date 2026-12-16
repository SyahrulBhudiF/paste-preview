import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { PasteApi } from "@/apis/paste-api";
import { makePasteRequestHandler } from "@/apis/paste-http";
import { PasteNotFoundError, PasteStorageError } from "@/infrastructure/errors/paste";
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

const origin = "https://paste.example.test:8443";
const path = "/api/pastes";
const paste: StoredPaste = {
	id: "sample-paste",
	content: "paste contents",
	language: "text",
	detectedLanguage: "text",
	createdAt: "2026-01-01T00:00:00.000Z",
	expiresAt: "2026-01-08T00:00:00.000Z",
};
const pastePath = `${path}/${paste.id}`;
const unlockPath = `${pastePath}/unlock`;
const payload = { content: paste.content, language: "text" } as const;
const phrase = ["sample", "phrase"].join("-");
const credentials = { password: phrase };

const post = (urlPath: string, body: string, headers?: HeadersInit) => {
	const requestHeaders = new Headers(headers);
	requestHeaders.set("content-type", "application/json");
	return new Request(`${origin}${urlPath}`, { method: "POST", headers: requestHeaders, body });
};

const setup = () => {
	const storage = {
		create: vi.fn<PasteStorageServiceContract["create"]>((_, requestOrigin) =>
			Effect.succeed(toCreatedPaste(paste, requestOrigin)),
		),
		getById: vi.fn<PasteStorageServiceContract["getById"]>(() => Effect.succeed(paste)),
		unlock: vi.fn<PasteStorageServiceContract["unlock"]>(() =>
			Effect.succeed({ status: "invalid" }),
		),
	};
	const rateLimit = {
		checkIp: vi.fn<PasteRateLimitContract["checkIp"]>(() => Effect.succeed(true)),
		checkUnlock: vi.fn<PasteRateLimitContract["checkUnlock"]>(() => Effect.succeed(true)),
	};
	const dependencies = Layer.mergeAll(
		Layer.succeed(PasteStorageService, PasteStorageService.of(storage)),
		Layer.succeed(PasteRateLimit, PasteRateLimit.of(rateLimit)),
	);
	const { handlePasteRequest, dispose } = makePasteRequestHandler(dependencies);
	onTestFinished(dispose);
	return { handlePasteRequest, storage, rateLimit };
};

describe("paste HTTP API", () => {
	it("round-trips the generated client and builds share URLs from the request origin", async () => {
		const { handlePasteRequest, storage } = setup();
		const params = { id: paste.id };
		const result = await Effect.runPromise(
			Effect.gen(function* () {
				const client = yield* HttpApiClient.make(PasteApi, { baseUrl: origin });
				return {
					created: yield* client.pastes.create({ payload }),
					read: yield* client.pastes.get({ params }),
					unlocked: yield* client.pastes.unlock({ params, payload: credentials }),
				};
			}).pipe(
				Effect.provide(FetchHttpClient.layer),
				Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
					handlePasteRequest(new Request(input, init)),
				),
			),
		);
		expect(result).toEqual({
			created: { id: paste.id, url: `${origin}/p/${paste.id}`, expiresAt: paste.expiresAt },
			read: { status: "open", paste },
			unlocked: { status: "invalid" },
		});
		expect(storage.create).toHaveBeenCalledWith(payload, origin);
		expect(storage.getById).toHaveBeenCalledWith(paste.id);
		expect(storage.unlock).toHaveBeenCalledWith({ ...params, ...credentials });
	});

	it("returns only the locked view, and preserves a missing paste as JSON null", async () => {
		const { handlePasteRequest, storage, rateLimit } = setup();
		storage.getById
			.mockReturnValueOnce(
				Effect.succeed({
					...paste,
					passwordVerifier: { salt: "fixture", hash: "fixture", iterations: 1 },
				}),
			)
			.mockReturnValueOnce(
				Effect.fail(new PasteNotFoundError({ message: "Missing", pasteId: paste.id })),
			);
		const request = new Request(`${origin}${pastePath}`);
		const locked = await handlePasteRequest(request);
		expect(locked.status).toBe(200);
		expect(locked.headers.get("cache-control")).toBe("no-store");
		expect(await locked.json()).toEqual({ status: "locked", expiresAt: paste.expiresAt });
		const missing = await handlePasteRequest(request);
		expect(missing.status).toBe(200);
		expect(await missing.json()).toBeNull();
		expect(rateLimit.checkIp).not.toHaveBeenCalled();
	});

	it("keeps IP limit failures separate from per-paste unlock results", async () => {
		const { handlePasteRequest, storage, rateLimit } = setup();
		rateLimit.checkIp
			.mockReturnValueOnce(Effect.succeed(false))
			.mockReturnValueOnce(Effect.succeed(false));
		storage.unlock.mockReturnValueOnce(Effect.succeed({ status: "rate-limited" }));
		storage.unlock.mockReturnValueOnce(Effect.succeed({ status: "unlocked", paste }));
		const blockedCreate = await handlePasteRequest(
			post(path, "{", { "CF-Connecting-IP": "192.0.2.1", "x-forwarded-for": "192.0.2.2" }),
		);
		const blockedUnlock = await handlePasteRequest(
			post(unlockPath, JSON.stringify(credentials), { "x-forwarded-for": "192.0.2.2" }),
		);
		for (const response of [blockedCreate, blockedUnlock]) {
			expect(response.status).toBe(429);
			expect(response.headers.get("cache-control")).toBe("no-store");
			expect(await response.json()).toEqual({
				_tag: "PasteIpRateLimitError",
				message: "Rate limit exceeded",
			});
		}
		expect(storage.create).not.toHaveBeenCalled();
		expect(storage.unlock).not.toHaveBeenCalled();

		const limited = await handlePasteRequest(post(unlockPath, JSON.stringify(credentials)));
		expect(limited.status).toBe(200);
		expect(await limited.json()).toEqual({ status: "rate-limited" });
		const unlocked = await handlePasteRequest(
			post(unlockPath, JSON.stringify({ ...credentials, id: "wrong-id" })),
		);
		expect(await unlocked.json()).toEqual({ status: "unlocked", paste });
		expect(unlocked.headers.get("cache-control")).toBe("no-store");
		expect(storage.unlock).toHaveBeenLastCalledWith({ ...credentials, id: paste.id });
		expect(rateLimit.checkIp.mock.calls).toEqual([
			["create", "192.0.2.1"],
			["unlock", "192.0.2.2"],
			["unlock", "unknown"],
			["unlock", "unknown"],
		]);
	});

	it("rejects malformed and invalid inputs before they reach storage", async () => {
		const { handlePasteRequest, storage } = setup();
		for (const request of [
			post(path, "{"),
			post(path, JSON.stringify({ ...payload, content: " " })),
			new Request(`${origin}${path}/bad`),
			post(unlockPath, JSON.stringify({ password: "" })),
		]) {
			const response = await handlePasteRequest(request);
			expect(response.status).toBe(400);
			expect(response.headers.get("cache-control")).toBe("no-store");
			expect(await response.json()).toMatchObject({
				status: 400,
				detail: "Request validation failed",
			});
		}
		expect(storage.create).not.toHaveBeenCalled();
		expect(storage.getById).not.toHaveBeenCalled();
		expect(storage.unlock).not.toHaveBeenCalled();
	});

	it("returns a typed HTTP error for a storage failure", async () => {
		const { handlePasteRequest, storage } = setup();
		storage.getById.mockReturnValueOnce(
			Effect.fail(
				new PasteStorageError({ message: "Could not read paste.", operation: "getById" }),
			),
		);
		const response = await handlePasteRequest(new Request(`${origin}${pastePath}`));
		expect(response.status).toBe(500);
		expect(response.headers.get("cache-control")).toBe("no-store");
		expect(await response.json()).toEqual({
			_tag: "PasteStorageError",
			message: "Could not read paste.",
			operation: "getById",
		});
	});
});

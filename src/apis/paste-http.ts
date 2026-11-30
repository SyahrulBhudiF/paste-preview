import { Effect, Layer } from "effect";
import { HttpRouter, HttpServer, HttpServerRequest } from "effect/http";
import { HttpApiBuilder, HttpApiMiddleware } from "effect/http-api";
import { PasteStorageError } from "@/infrastructure/errors/paste";
import { toPasteReadResult } from "@/infrastructure/paste/views";
import type { PasteStorageServiceContract } from "@/infrastructure/services/paste-storage";
import { PasteApi, PasteIpRateLimit, PasteIpRateLimitError } from "./paste-api";

export const makePasteRequestHandler = (
	storage: Effect.Effect<PasteStorageServiceContract>,
	checkIpLimit: (key: string) => Promise<boolean>,
) => {
	const IpRateLimitLive = Layer.succeed(PasteIpRateLimit, (next, { endpoint }) =>
		Effect.gen(function* () {
			const { headers } = yield* HttpServerRequest.HttpServerRequest;
			const ip = headers["cf-connecting-ip"] ?? headers["x-forwarded-for"] ?? "unknown";
			const allowed = yield* Effect.tryPromise({
				try: () => checkIpLimit(`${endpoint.identifier}:${ip}`),
				catch: () =>
					new PasteStorageError({
						message: "Could not check IP rate limit.",
						operation: endpoint.identifier,
					}),
			});
			if (!allowed)
				return yield* new PasteIpRateLimitError({ message: "Rate limit exceeded" });
			return yield* next;
		}),
	);

	const PastesLive = HttpApiBuilder.group(PasteApi, "pastes", (handlers) =>
		Effect.map(storage, (service) =>
			handlers
				.handle("create", ({ payload, request }) =>
					service.create(payload, new URL(request.originalUrl).origin),
				)
				.handle("get", ({ params }) =>
					service.getById(params.id).pipe(
						Effect.map(toPasteReadResult),
						Effect.catchTag("PasteNotFoundError", () => Effect.succeed(null)),
					),
				)
				.handle("unlock", ({ params, payload }) =>
					service.unlock({ ...params, ...payload }),
				),
		),
	).pipe(Layer.provide([IpRateLimitLive, HttpApiMiddleware.layerProblemDetails()]));

	const { handler, dispose } = HttpRouter.toWebHandler(
		HttpApiBuilder.layer(PasteApi).pipe(Layer.provide([PastesLive, HttpServer.layerServices])),
		{ disableLogger: true },
	);

	const handlePasteRequest = async (request: Request): Promise<Response> => {
		const response = await handler(request);
		response.headers.set("cache-control", "no-store");
		return response;
	};
	return { handlePasteRequest, dispose };
};

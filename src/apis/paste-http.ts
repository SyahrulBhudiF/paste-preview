import { Effect, Layer } from "effect";
import { HttpRouter, HttpServer, HttpServerRequest } from "effect/http";
import { HttpApiBuilder, HttpApiMiddleware } from "effect/http-api";
import { PasteStorageError } from "@/infrastructure/errors/paste";
import { toPasteReadResult } from "@/infrastructure/paste/views";
import { PasteRateLimit, PasteStorageService } from "@/infrastructure/services";
import { PasteApi, PasteIpRateLimit, PasteIpRateLimitError } from "./paste-api";

const logStorageFailure = <A>(effect: Effect.Effect<A, PasteStorageError>) =>
	Effect.tapError(effect, (error) => Effect.logError("Paste API request failed.", error));

export const PasteIpRateLimitLive = Layer.effect(
	PasteIpRateLimit,
	Effect.gen(function* () {
		const rateLimit = yield* PasteRateLimit;
		return PasteIpRateLimit.of(
			Effect.fn("PasteIpRateLimit.middleware")(function* (next, { endpoint }) {
				const { headers } = yield* HttpServerRequest.HttpServerRequest;
				const ip = headers["cf-connecting-ip"] ?? headers["x-forwarded-for"] ?? "unknown";
				const allowed = yield* rateLimit
					.checkIp(endpoint.identifier, ip)
					.pipe(
						Effect.tapError((error) =>
							Effect.logError("Could not check IP rate limit.", error),
						),
					);
				if (!allowed) {
					return yield* new PasteIpRateLimitError({ message: "Rate limit exceeded" });
				}
				return yield* next;
			}),
		);
	}),
);

export const PastesLive = HttpApiBuilder.group(
	PasteApi,
	"pastes",
	Effect.fn("PasteApi.pastes")(function* (handlers) {
		const storage = yield* PasteStorageService;
		return handlers.handleAll({
			create: ({ payload, request }) =>
				logStorageFailure(storage.create(payload, new URL(request.originalUrl).origin)),
			get: ({ params }) =>
				logStorageFailure(
					storage.getById(params.id).pipe(
						Effect.map(toPasteReadResult),
						Effect.catchTag("PasteNotFoundError", () => Effect.succeed(null)),
					),
				),
			unlock: ({ params, payload }) =>
				logStorageFailure(storage.unlock({ ...params, ...payload })),
		});
	}),
);

const PastesWithMiddleware = PastesLive.pipe(
	Layer.provide([PasteIpRateLimitLive, HttpApiMiddleware.layerProblemDetails()]),
);

export const makePasteRequestHandler = (
	dependencies: Layer.Layer<PasteStorageService | PasteRateLimit>,
) => {
	const RoutesLive = HttpApiBuilder.layer(PasteApi).pipe(
		Layer.provide([PastesWithMiddleware, HttpServer.layerServices]),
		Layer.provide(dependencies),
	);

	const { handler, dispose } = HttpRouter.toWebHandler(RoutesLive, { disableLogger: true });

	const handlePasteRequest = async (request: Request): Promise<Response> => {
		const response = await handler(request);
		response.headers.set("cache-control", "no-store");
		return response;
	};
	return { handlePasteRequest, dispose };
};

import { Context, Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { PasteApi, PasteIpRateLimitError } from "@/apis/paste-api";
import type { CreatedPaste, PasteUnlockResult } from "@/infrastructure/schemas/paste";
import type { CreatePasteInput, UnlockPasteInput } from "@/libs/schemas/paste";

export class PasteClient extends Context.Service<
	PasteClient,
	{
		readonly create: (input: CreatePasteInput) => Effect.Effect<CreatedPaste, string>;
		readonly unlock: (input: UnlockPasteInput) => Effect.Effect<PasteUnlockResult, string>;
	}
>()("app/PasteClient") {
	static readonly layer = Layer.effect(
		this,
		Effect.gen(function* () {
			const { pastes } = yield* HttpApiClient.make(PasteApi);
			return {
				create: (payload) =>
					pastes
						.create({ payload })
						.pipe(
							Effect.mapError((error) =>
								error instanceof PasteIpRateLimitError
									? "Too many save attempts. Please try again shortly."
									: "Could not save paste.",
							),
						),
				unlock: ({ id, password }) =>
					pastes
						.unlock({ params: { id }, payload: { password } })
						.pipe(
							Effect.mapError((error) =>
								error instanceof PasteIpRateLimitError
									? "Too many attempts. Please try again shortly."
									: "Could not unlock this paste. Please try again.",
							),
						),
			};
		}),
	).pipe(Layer.provide(FetchHttpClient.layer));
}

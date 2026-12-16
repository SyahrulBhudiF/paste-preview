import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { PasteApi, PasteIpRateLimitError } from "@/apis/paste-api";
import type { CreatedPaste, PasteUnlockResult } from "@/infrastructure/schemas/paste";
import type { CreatePasteInput, UnlockPasteInput } from "@/libs/schemas/paste";

export class PasteClientError extends Schema.TaggedError<PasteClientError>()("PasteClientError", {
	message: Schema.String,
	operation: Schema.Literals(["create", "unlock"]),
}) {}

export class PasteClient extends Context.Service<
	PasteClient,
	{
		readonly create: (input: CreatePasteInput) => Effect.Effect<CreatedPaste, PasteClientError>;
		readonly unlock: (
			input: UnlockPasteInput,
		) => Effect.Effect<PasteUnlockResult, PasteClientError>;
	}
>()("paste-preview/features/paste-preview/PasteClient") {
	static readonly layer = Layer.effect(
		PasteClient,
		Effect.gen(function* () {
			const { pastes } = yield* HttpApiClient.make(PasteApi);

			const create = Effect.fn("PasteClient.create")(function* (payload: CreatePasteInput) {
				return yield* pastes.create({ payload }).pipe(
					Effect.mapError(
						(error) =>
							new PasteClientError({
								message:
									error instanceof PasteIpRateLimitError
										? "Too many save attempts. Please try again shortly."
										: "Could not save paste.",
								operation: "create",
							}),
					),
				);
			});

			const unlock = Effect.fn("PasteClient.unlock")(function* ({
				id,
				password,
			}: UnlockPasteInput) {
				return yield* pastes.unlock({ params: { id }, payload: { password } }).pipe(
					Effect.mapError(
						(error) =>
							new PasteClientError({
								message:
									error instanceof PasteIpRateLimitError
										? "Too many attempts. Please try again shortly."
										: "Could not unlock this paste. Please try again.",
								operation: "unlock",
							}),
					),
				);
			});

			return PasteClient.of({ create, unlock });
		}),
	).pipe(Layer.provide(FetchHttpClient.layer));
}

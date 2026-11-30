import { Command } from "@effect/ui";
import { Effect, Schema } from "effect";

export const CopyText = Command.make(
	"CopyText",
	{ args: { text: Schema.String, success: Schema.String } },
	({ text, success }) =>
		Effect.tryPromise(() => navigator.clipboard.writeText(text)).pipe(
			Effect.match({
				onSuccess: () => success,
				onFailure: () => "Could not copy to clipboard.",
			}),
		),
);

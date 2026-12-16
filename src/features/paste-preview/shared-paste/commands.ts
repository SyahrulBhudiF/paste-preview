import { Command } from "@effect/ui";
import { Effect, Redacted, Schema } from "effect";
import { downloadText } from "@/libs/download";
import { PasteClient } from "../paste-client";
import { PastePassword, SharedPasteMessage } from "./schema";

export class UnlockPaste extends Command.Service<UnlockPaste>()("shared-paste/UnlockPaste", {
	args: { id: Schema.String, password: PastePassword },
	success: SharedPasteMessage,
}) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const client = yield* PasteClient;
			return ({ id, password }) =>
				client.unlock({ id, password: Redacted.value(password) }).pipe(
					Effect.match({
						onSuccess: (result) =>
							result.status === "unlocked"
								? SharedPasteMessage.SucceededUnlockPaste({
										paste: Redacted.make(result.paste),
									})
								: SharedPasteMessage.FailedUnlockPaste({
										message:
											result.status === "invalid"
												? "Paste not found or password incorrect."
												: "Too many attempts. Please try again shortly.",
									}),
						onFailure: (error) =>
							SharedPasteMessage.FailedUnlockPaste({ message: error.message }),
					}),
				);
		}),
	);
}

export const DownloadPaste = Command.make(
	"DownloadPaste",
	{
		args: { content: Schema.Redacted(Schema.String), filename: Schema.String },
	},
	({ content, filename }) => Effect.sync(() => downloadText(Redacted.value(content), filename)),
);

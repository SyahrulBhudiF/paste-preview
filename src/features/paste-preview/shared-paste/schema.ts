import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Redacted, Schema } from "effect";
import { PasteReadResultSchema, PublicPasteSchema } from "@/infrastructure/schemas/paste";

const SharedPasteProps = Schema.Struct({ id: Schema.String, paste: PasteReadResultSchema });
export const PastePassword = Schema.Redacted(Schema.String);
const UnlockedPaste = Schema.Redacted(PublicPasteSchema);

export const SharedPasteMessage = UiSchema.TaggedEnum({
	RequestedOpenUnlockDialog: {},
	RequestedCloseUnlockDialog: {},
	SubmittedPassword: { password: PastePassword },
	SucceededUnlockPaste: { paste: UnlockedPaste },
	FailedUnlockPaste: { message: Schema.String },
	ToggledMode: {},
	ToggledLines: {},
	ToggledWrap: {},
	ClickedCopySource: {},
	ClickedDownloadSource: {},
	CompletedCopyText: { message: Schema.String },
});
export type SharedPasteMessage = typeof SharedPasteMessage.Type;

const SharedPasteModel = Schema.Struct({
	unlocked: Schema.NullOr(UnlockedPaste),
	unlockOpen: Schema.Boolean,
	unlocking: Schema.Boolean,
	error: Schema.String,
	source: Schema.Boolean,
	lines: Schema.Boolean,
	wrap: Schema.Boolean,
	feedback: Schema.String,
});
export type SharedPasteModel = typeof SharedPasteModel.Type;

export const SharedPasteDefinition = Html.component({
	name: "SharedPaste",
	props: SharedPasteProps,
	model: SharedPasteModel,
	message: SharedPasteMessage,
	restore: false,
});

export const getVisiblePaste = (
	result: typeof PasteReadResultSchema.Type,
	unlocked: SharedPasteModel["unlocked"],
) => (result.status === "open" ? result.paste : unlocked && Redacted.value(unlocked));

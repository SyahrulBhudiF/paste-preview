import { Command } from "@effect/ui";
import { Redacted } from "effect";
import { getDownloadName } from "@/libs/download";
import { normalizeLanguage } from "@/libs/language";
import { CopyText } from "../components/copy-text";
import { DownloadPaste, UnlockPaste } from "./commands";
import { getVisiblePaste, SharedPasteDefinition, SharedPasteMessage } from "./schema";

export const initSharedPaste = SharedPasteDefinition.init(({ props }) => ({
	unlocked: null,
	unlockOpen: props.paste.status === "locked",
	unlocking: false,
	error: "",
	source: false,
	lines: true,
	wrap: false,
	feedback: "",
}));

export const updateSharedPaste = SharedPasteDefinition.update({
	RequestedOpenUnlockDialog: ($) => $.evolve({ unlockOpen: true }),
	RequestedCloseUnlockDialog: ($) =>
		$.model.unlocking ? $.model : $.evolve({ unlockOpen: false, error: "" }),
	SubmittedPassword: ($, { password }) =>
		$.model.unlocking || !Redacted.value(password)
			? $.model
			: $.evolve({ unlocking: true, error: "" }).run(
					UnlockPaste.make({ id: $.props.id, password }),
				),
	SucceededUnlockPaste: ($, { paste }) =>
		$.evolve({
			unlocking: false,
			unlockOpen: false,
			unlocked: paste,
			feedback: "Paste unlocked",
		}),
	FailedUnlockPaste: ($, { message }) => $.evolve({ unlocking: false, error: message }),
	ToggledMode: ($) => $.evolve({ source: !$.model.source }),
	ToggledLines: ($) => $.evolve({ lines: !$.model.lines }),
	ToggledWrap: ($) => $.evolve({ wrap: !$.model.wrap }),
	ClickedCopySource: ($) => {
		const paste = getVisiblePaste($.props.paste, $.model.unlocked);
		if (!paste) return $.model;
		return $.run(
			CopyText.make({ text: paste.content, success: "Source copied" }).pipe(
				Command.map((message) => SharedPasteMessage.CompletedCopyText({ message })),
			),
		);
	},
	ClickedDownloadSource: ($) => {
		const paste = getVisiblePaste($.props.paste, $.model.unlocked);
		if (!paste) return $.model;
		const language = paste.language === "auto" ? paste.detectedLanguage : paste.language;
		return $.run(
			DownloadPaste.make({
				content: Redacted.make(paste.content),
				filename: getDownloadName(normalizeLanguage(language)),
			}).pipe(Command.asNoop),
		);
	},
	CompletedCopyText: ($, { message }) => $.evolve({ feedback: message }),
});

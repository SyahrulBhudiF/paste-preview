import { Mount } from "@effect/ui";
import type { Html } from "@effect/ui/html";
import { css } from "@styled/css";
import { buttonRecipe } from "@/components/ui/button.styles";
import { PasteExpiryOptions } from "@/libs/schemas/paste";
import { EditorPanes } from "../components/editor-panes";
import { EditorPasswordDialog } from "../components/editor-password-dialog";
import { LanguagePicker } from "../components/language-picker";
import { getPasteLanguageView } from "../paste-language-view";
import { getShareLink } from "../share-link";
import { featureMainStyles } from "../styles";
import { fieldErrorStyles } from "../styles/field-errors";
import {
	expirySelectStyles,
	formShellStyles,
	optionsBarStyles,
	saveButtonStyles,
	shareLink,
	titleFieldStyles,
	titleInputStyles,
} from "../styles/form";
import { workspaceChrome } from "../styles/workspace";
import { PasteEditorMessage, type PasteEditorModel } from "./schema";
import { RestoreDraft } from "./update";

const chrome = workspaceChrome();
const share = shareLink();

export const PasteEditorView = (h: Html.H<PasteEditorMessage>, model: PasteEditorModel) => {
	const { draft, saving } = model;
	const { previewLanguage, languageLabel } = getPasteLanguageView(
		model.previewContent,
		draft.language,
	);
	const link = getShareLink(model.saved, { ...draft, password: "" });
	return h.main
		.class(css(featureMainStyles))
		.onMount(
			RestoreDraft().pipe(
				Mount.map((restored) =>
					PasteEditorMessage.CompletedRestoreDraft({ draft: restored }),
				),
			),
		)
		.children(
			h.div.class(css(formShellStyles)).children(
				h.header.class(chrome.header).children(
					h.h1.class(chrome.wordmark).children("paste", h.span("/"), "preview"),
					LanguagePicker(h, {
						props: { value: draft.language, label: languageLabel, disabled: saving },
						onEmit: {
							Picked: ({ value }) => PasteEditorMessage.PickedLanguage({ value }),
						},
					}),
					h.button
						.class(buttonRecipe({ size: "sm" }), css(saveButtonStyles))
						.attr("type", "button")
						.disabled(saving || !draft.content.trim())
						.on("click", PasteEditorMessage.ClickedSave())
						.children(saving ? "Saving..." : "Save & share"),
				),
				h.div.class(css(optionsBarStyles)).children(
					h.div.class(css(titleFieldStyles)).children(
						h.input
							.class(css(titleInputStyles))
							.attrs({
								"aria-label": "Paste title (optional)",
								maxlength: "120",
								placeholder: "Title (optional)",
							})
							.value(draft.title)
							.disabled(saving)
							.on("input", ({ value }) => PasteEditorMessage.EditedTitle({ value })),
					),
					h.select
						.class(css(expirySelectStyles))
						.attr("aria-label", "Paste expiry")
						.value(draft.expiresIn)
						.disabled(saving)
						.on("change", ({ value }) => {
							const expiry = PasteExpiryOptions.find(
								(option) => option.value === value,
							);
							return (
								expiry && PasteEditorMessage.SelectedExpiry({ value: expiry.value })
							);
						})
						.children(
							PasteExpiryOptions.map(({ value, label }) =>
								h.option.key(value).attr("value", value).children(label),
							),
						),
					EditorPasswordDialog(h, model),
				),
				link.shareUrl &&
					h.output.class(share.banner).children(
						h.span
							.class(share.label)
							.children(
								link.passwordProtected ? "Password protected" : "Public link",
							),
						h.a.class(share.link).attr("href", link.shareUrl).children(link.shareUrl),
						h.button
							.class(buttonRecipe({ size: "sm", variant: "ghost" }))
							.on("click", PasteEditorMessage.ClickedCopyLink({ url: link.shareUrl }))
							.children("Copy link"),
						link.passwordProtected &&
							h.span.class(share.note).children("Share the password separately."),
					),
				model.error &&
					h.p.class(css(fieldErrorStyles)).attr("role", "alert").children(model.error),
				EditorPanes(h, model, previewLanguage),
				h.footer
					.class(chrome.status)
					.children(
						h.span(
							`${draft.content.split("\n").length.toLocaleString()} lines · ${draft.content.length.toLocaleString()} characters · UTF-8`,
						),
						h.span.class(chrome.language).children(languageLabel),
						h.span
							.class(chrome.expiry)
							.children(
								`Expires in ${PasteExpiryOptions.find(({ value }) => value === draft.expiresIn)?.label ?? "7 days"}`,
							),
						h.span.attr("role", "status").children(model.feedback),
					),
			),
		);
};

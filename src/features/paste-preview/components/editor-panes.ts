import type { Html } from "@effect/ui/html";
import { css } from "@styled/css";
import { MaxPasteContentLength, type PasteLanguage } from "@/libs/schemas/paste";
import { PasteEditorMessage, type PasteEditorModel } from "../editor/schema";
import { LivePreviewCharacterLimit } from "../preview-limit";
import { codeEditor } from "../styles/code-editor";
import { optionsGroupStyles } from "../styles/code-options";
import { panes } from "../styles/panes";
import { workspaceChrome } from "../styles/workspace";
import { PastePreview } from "./preview";

const chrome = workspaceChrome();
const actions = workspaceChrome({ actionBlocked: true });

export const EditorPanes = (
	h: Html.H<PasteEditorMessage>,
	model: PasteEditorModel,
	language: PasteLanguage,
) => {
	const { draft, saving, lines, wrap } = model;
	const editor = codeEditor({ lineNumbers: lines, wrap });
	const pane = panes({ pane: model.pane });
	return [
		h.fieldset
			.class(pane.switch)
			.attr("aria-label", "Visible pane")
			.children(
				h.button
					.class(chrome.tab)
					.attr("aria-pressed", model.pane === "editor" ? "true" : "false")
					.on("click", PasteEditorMessage.ClickedSourcePane())
					.children("Source"),
				h.button
					.class(chrome.tab)
					.attr("aria-pressed", model.pane === "preview" ? "true" : "false")
					.on("click", PasteEditorMessage.ClickedPreviewPane())
					.children("Preview"),
			),
		h.div.class(pane.grid).children(
			h.section
				.class(pane.editorPane)
				.attr("aria-label", "Source editor")
				.children(
					h.div.class(chrome.toolbar).children(
						h.label.class(chrome.label).attr("for", "paste-content").children("Source"),
						h.div.class(css(optionsGroupStyles)).children(
							h.button
								.class(actions.action)
								.attr("aria-pressed", lines ? "true" : "false")
								.disabled(wrap)
								.on("click", PasteEditorMessage.ToggledLines())
								.children(`Line numbers: ${lines ? "on" : "off"}`),
							h.button
								.class(actions.action)
								.attr("aria-pressed", wrap ? "true" : "false")
								.on("click", PasteEditorMessage.ToggledWrap())
								.children(`Wrap: ${wrap ? "on" : "off"}`),
						),
					),
					h.div.class(pane.editorBody).children(
						h.div.class(editor.root).children(
							lines &&
								h.pre
									.class(editor.gutter)
									.attr("aria-hidden", "true")
									.children(
										h.span
											.style({
												display: "block",
												transform: `translateY(${-model.scrollTop}px)`,
											})
											.children(
												draft.content
													.split("\n")
													.map((_, index) => index + 1)
													.join("\n"),
											),
									),
							h.textarea
								.class(editor.textarea)
								.attrs({
									id: "paste-content",
									"aria-label": "Paste content",
									maxlength: String(MaxPasteContentLength),
									placeholder: "Paste code, Markdown, HTML, or notes...",
									spellcheck: "false",
									wrap: wrap ? "soft" : "off",
								})
								.value(draft.content)
								.disabled(saving)
								.on("input", ({ value }) =>
									PasteEditorMessage.EditedContent({ value }),
								)
								.on("scroll", ({ top }) =>
									PasteEditorMessage.ScrolledEditor({ top }),
								),
						),
					),
				),
			h.section
				.class(pane.previewPane)
				.attr("aria-label", "Live preview")
				.children(
					h.div
						.class(chrome.toolbar)
						.children(
							h.h2.class(chrome.label).children("Preview"),
							h.button
								.class(chrome.action)
								.disabled(!draft.content.trim())
								.on("click", PasteEditorMessage.ClickedCopySource())
								.children("Copy"),
						),
					h.div.class(pane.previewBody).children(
						PastePreview(h, {
							props: {
								content: model.previewContent,
								language,
								showLineNumbers: lines,
								wrap,
								characterLimit: LivePreviewCharacterLimit,
							},
						}),
					),
				),
		),
	] as const;
};

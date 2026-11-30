import type { Html } from "@effect/ui/html";
import { css } from "@styled/css";
import type { PublicPaste } from "@/infrastructure/schemas/paste";
import { isHtmlLanguage, isMarkdownLanguage } from "@/libs/language";
import { formatExpiry } from "@/libs/utils/time";
import { type SharedPasteModel, SharedPasteMessage } from "../shared-paste/schema";
import { optionsGroupStyles } from "../styles/code-options";
import { pasteWorkspace } from "../styles/paste-workspace";
import { workspaceChrome } from "../styles/workspace";
import { PastePreview } from "./preview";

const workspace = pasteWorkspace();
const toolbar = workspaceChrome({ toolbarWrap: true });

export const SharedPasteWorkspace = (
	h: Html.H<SharedPasteMessage>,
	model: SharedPasteModel,
	paste: PublicPaste,
	language: string,
) => {
	const hasRenderedPreview = isHtmlLanguage(language) || isMarkdownLanguage(language);
	const source = model.source || !hasRenderedPreview;
	return [
		h.section
			.class(workspace.root)
			.attr("aria-label", "Shared paste")
			.children(
				h.div.class(toolbar.toolbar).children(
					h.span.class(toolbar.label).children(source ? "Source" : "Preview"),
					source &&
						h.div.class(css(optionsGroupStyles)).children(
							h.button
								.class(toolbar.action)
								.attr("aria-pressed", model.lines ? "true" : "false")
								.on("click", SharedPasteMessage.ToggledLines())
								.children(`Line numbers: ${model.lines ? "on" : "off"}`),
							h.button
								.class(toolbar.action)
								.attr("aria-pressed", model.wrap ? "true" : "false")
								.on("click", SharedPasteMessage.ToggledWrap())
								.children(`Wrap: ${model.wrap ? "on" : "off"}`),
						),
					hasRenderedPreview &&
						h.button
							.class(toolbar.action)
							.on("click", SharedPasteMessage.ToggledMode())
							.children(source ? "View preview" : "View source"),
					h.button
						.class(toolbar.action)
						.on("click", SharedPasteMessage.ClickedCopySource())
						.children("Copy source"),
					h.button
						.class(toolbar.action)
						.on("click", SharedPasteMessage.ClickedDownloadSource())
						.children("Download"),
				),
				h.div.class(workspace.body).children(
					PastePreview(h, {
						props: {
							content: paste.content,
							language,
							source,
							showLineNumbers: model.lines,
							wrap: model.wrap,
						},
					}),
				),
			),
		h.footer
			.class(toolbar.status)
			.children(
				h.span(
					`${paste.content.split("\n").length.toLocaleString()} lines · ${paste.content.length.toLocaleString()} characters`,
				),
				h.span(formatExpiry(paste.expiresAt)),
				h.span.attr("role", "status").children(model.feedback),
			),
	];
};

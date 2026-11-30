import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Schema } from "effect";
import { limitPreviewContent } from "@/features/paste-preview/preview-limit";
import { preview } from "@/features/paste-preview/styles/preview";
import { normalizeLanguage } from "@/libs/language";
import { CodePreview } from "./code";
import { HtmlPreview } from "./html";
import { MarkdownPreview } from "./markdown";

const styles = preview();
const Message = UiSchema.TaggedEnum({ ShowFull: {} });

export const PastePreview = Html.component({
	name: "PastePreview",
	props: Schema.Struct({
		content: Schema.String,
		language: Schema.String,
		showLineNumbers: Schema.optionalKey(Schema.Boolean),
		wrap: Schema.optionalKey(Schema.Boolean),
		characterLimit: Schema.optionalKey(Schema.Number),
		source: Schema.optionalKey(Schema.Boolean),
	}),
	model: Schema.NullOr(Schema.String),
	message: Message,
}).make({
	init: () => null,
	update: ($) => $.props.content,
	view: (h, expandedContent) => {
		const { content, characterLimit, source, showLineNumbers = true, wrap = false } = h.props;
		const language = normalizeLanguage(h.props.language);
		const limit = characterLimit ?? Number.POSITIVE_INFINITY;
		const truncated = content.length > limit && expandedContent !== content;
		const previewContent = truncated ? limitPreviewContent(content, limit) : content;
		if (!content.trim()) return h.p.class(styles.empty).children("Nothing to preview yet.");

		const body = !previewContent.trim()
			? h.p.class(styles.empty).children("Nothing to preview yet.")
			: !source && language === "markdown"
				? MarkdownPreview(h, { props: { content: previewContent } })
				: !source && language === "html"
					? HtmlPreview(h, { props: { content: previewContent } })
					: CodePreview(h, {
							props: { content: previewContent, language, showLineNumbers, wrap },
						});
		if (!truncated) return body;

		return h.div
			.class(styles.limited)
			.children(
				h.div
					.class(styles.banner)
					.children(
						h.span.children(
							`Preview limited to the first ${limit.toLocaleString()} characters of ${content.length.toLocaleString()}.`,
						),
						h.button
							.class(styles.showFull)
							.attr("type", "button")
							.on("click", Message.ShowFull())
							.children("Show full preview"),
					),
				h.div.class(styles.body).children(body),
			);
	},
});

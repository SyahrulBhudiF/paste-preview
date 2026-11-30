import { Command, UiSchema } from "@effect/ui";
import type { View } from "@effect/ui";
import { Html, Markdown } from "@effect/ui/html";
import { parseCodeDiffNotation } from "@tanstack/highlight/markdown";
import type { BlockNode, InlineNode, TableCellNode } from "@tanstack/markdown";
import { parseMarkdown } from "@tanstack/markdown/parser";
import { Effect, Match, Schema, Stream } from "effect";
import { markdown } from "@/features/paste-preview/styles/markdown";
import { highlighter } from "@/libs/highlight";
import { highlightedTokens } from "./code";

const styles = markdown();
const CopyMessage = UiSchema.TaggedEnum({ Copy: {}, Copied: { copied: Schema.Boolean } });
const CopyCode = Command.make(
	"CopyMarkdownCode",
	{ args: { text: Schema.String }, stream: true, mode: "switch" },
	({ text }) =>
		Stream.fromEffect(
			Effect.tryPromise(async () => {
				if (!text || !navigator.clipboard) return false;
				await navigator.clipboard.writeText(text);
				return true;
			}).pipe(Effect.orElseSucceed(() => false)),
		).pipe(
			Stream.flatMap((copied) =>
				Stream.concat(
					Stream.make(CopyMessage.Copied({ copied })),
					copied
						? Stream.fromEffect(
								Effect.sleep("1500 millis").pipe(
									Effect.as(CopyMessage.Copied({ copied: false })),
								),
							)
						: Stream.empty,
				),
			),
		),
);

const CodeBlock = Html.component({
	name: "MarkdownCodeBlock",
	props: Schema.Struct({
		content: Schema.String,
		language: Schema.String,
		highlightLines: Schema.Array(Schema.Number),
	}),
	model: Schema.Boolean,
	message: CopyMessage,
}).make({
	init: () => false,
	update: ($, message) => {
		if (message._tag === "Copied") return message.copied;
		return $.run(
			CopyCode.make({ text: parseCodeDiffNotation($.props.content).code.trimEnd() }),
		);
	},
	view: (h, copied) => {
		const { content, language, highlightLines } = h.props;
		const { code, decorations } = parseCodeDiffNotation(content);
		for (const lines of highlightLines)
			decorations.push({ className: "th-line--highlighted", lines });
		const { tokens } = highlighter.tokenize(code, { lang: language });
		return h.div.class(styles.copyWrap).children(
			h.button
				.class(styles.copyButton)
				.attrs({ type: "button", "aria-label": copied ? "Code copied" : "Copy code" })
				.on("click", CopyMessage.Copy())
				.children(copied ? "Copied" : "Copy"),
			h.pre
				.class(styles.codeBlock, "tm-code", "tm-code--line-numbers")
				.attr("data-lang", language)
				.children(h.code.children(highlightedTokens(h, tokens, decorations))),
		);
	},
});

function markdownView(h: Html.H<never>, content: string) {
	let fence = 0;
	const renderInline = (node: InlineNode): View.Content<never> =>
		Match.value(node).pipe(
			Match.when({ type: "text" }, (node) => h.text(node.value)),
			Match.when({ type: "inlineHtml" }, (node) => h.text(node.value)),
			Match.when({ type: "inlineCode" }, (node) => h.code.children(node.value)),
			Match.when({ type: "strong" }, (node) =>
				h.strong.children(node.children.map(renderInline)),
			),
			Match.when({ type: "emphasis" }, (node) =>
				h.em.children(node.children.map(renderInline)),
			),
			Match.when({ type: "strike" }, (node) =>
				h.del.children(node.children.map(renderInline)),
			),
			Match.when({ type: "break" }, () => h.br),
			Match.when({ type: "footnoteReference" }, (node) => {
				const ref = node.referenceIndex ?? 1;
				return h.sup.children(
					h.a
						.id(h.id(`footnote-ref-${node.id}`, ref))
						.attrs({
							href: `#${h.id("footnote", node.id)}`,
							"aria-describedby": h.id("footnote-label"),
						})
						.children(String(node.number)),
				);
			}),
			Match.when({ type: "link" }, (node) => {
				const external = /^https?:\/\//i.test(node.href);
				return h.a
					.attrs({
						href: node.href,
						title: node.title,
						rel: external ? "nofollow noopener noreferrer" : undefined,
						target: external ? "_blank" : undefined,
					})
					.children(node.children.map(renderInline));
			}),
			Match.when({ type: "image" }, (node) =>
				h.img.attrs({
					src: node.src || undefined,
					alt: node.alt,
					title: node.title,
				}),
			),
			Match.when({ type: "inlineComponent" }, (node) =>
				h.span.children(node.children.map(renderInline)),
			),
			Match.exhaustive,
		);

	const renderBlock = (node: BlockNode): View.Content<never> =>
		Match.value(node).pipe(
			Match.when({ type: "heading" }, (node) =>
				h.el(`h${node.depth}`, node.children.map(renderInline)),
			),
			Match.when({ type: "paragraph" }, (node) =>
				h.p.children(node.children.map(renderInline)),
			),
			Match.when({ type: "html" }, (node) => h.p.children(node.value)),
			Match.when({ type: "thematicBreak" }, () => h.hr),
			Match.when({ type: "blockquote" }, (node) =>
				h.blockquote.children(node.children.map(renderBlock)),
			),
			Match.when({ type: "code" }, (node) => {
				const language = node.lang ?? "plaintext";
				const block = CodeBlock(h, {
					key: String(++fence),
					props: {
						content: node.value,
						language,
						highlightLines: node.highlightLines ?? [],
					},
				});
				return node.title
					? h.figure
							.class("tm-code-frame")
							.attr("data-lang", language)
							.children(h.figcaption.children(node.title), block)
					: block;
			}),
			Match.when({ type: "list" }, (node) => {
				const items = node.items.map((item) =>
					h.li.children(
						item.checked === undefined
							? null
							: [
									h.input.attrs({
										type: "checkbox",
										disabled: "",
										checked: item.checked ? "" : undefined,
									}),
									" ",
								],
						item.children.flatMap((block) =>
							!node.loose && block.type === "paragraph"
								? block.children.map(renderInline)
								: renderBlock(block),
						),
					),
				);
				return node.ordered
					? h.ol
							.attr(
								"start",
								node.start === undefined ? undefined : String(node.start),
							)
							.children(items)
					: h.ul.children(items);
			}),
			Match.when({ type: "table" }, (node) => {
				const row = (cells: TableCellNode[], header: boolean) =>
					h.tr.children(
						cells.map((cell, index) =>
							(header ? h.th : h.td)
								.style({ textAlign: node.align[index] })
								.children(cell.children.map(renderInline)),
						),
					);
				return h.table.children(
					h.thead.children(row(node.header, true)),
					h.tbody.children(node.rows.map((cells) => row(cells, false))),
				);
			}),
			Match.when({ type: "footnotes" }, (node) =>
				h.section
					.class("footnotes")
					.attr("data-footnotes", "")
					.children(
						h.h2.id(h.id("footnote-label")).class("sr-only").children("Footnotes"),
						h.ol.children(
							node.items.map((item) =>
								h.li.id(h.id("footnote", item.id)).children(
									item.children.map(renderBlock),
									Array.from({ length: item.referenceCount ?? 1 }, (_, index) =>
										h.a
											.attrs({
												"aria-label": `Back to reference ${item.number}${index ? `-${index + 1}` : ""}`,
												href: `#${h.id(`footnote-ref-${item.id}`, index + 1)}`,
											})
											.children("↩"),
									),
								),
							),
						),
					),
			),
			Match.when({ type: "callout" }, (node) =>
				h.div
					.class("markdown-alert", `markdown-alert-${node.kind.toLowerCase()}`)
					.children(
						h.p.class("markdown-alert-title").children(node.title),
						h.div
							.class("markdown-alert-content")
							.children(node.children.map(renderBlock)),
					),
			),
			Match.when({ type: "component" }, (node) =>
				h.div.children(node.children.map(renderBlock)),
			),
			Match.exhaustive,
		);

	const document = parseMarkdown(content, {
		allowHtml: false,
		frontmatter: false,
		headingIds: false,
		urlTransform: (url, kind, sanitized) =>
			(url && !sanitized) ||
			!Markdown.isAllowedUrl(sanitized) ||
			(kind === "link" && /^tel:/i.test(sanitized))
				? null
				: sanitized,
	});
	return h.article
		.class("markdown-renderer", "markdown-body", styles.article)
		.children(document.children.map(renderBlock));
}

export const MarkdownPreview = Html.component({
	name: "MarkdownPreview",
	props: Schema.Struct({ content: Schema.String }),
	model: Schema.Void,
	message: Schema.Never,
}).make({
	init: () => undefined,
	update: ($) => $.model,
	view: (h) => h.lazy(markdownView, h.props.content),
});

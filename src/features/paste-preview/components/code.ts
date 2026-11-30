import { Component, Mount, UiSchema } from "@effect/ui";
import type { View } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { renderTokens } from "@tanstack/highlight/core";
import type {
	HighlightDecoration,
	HighlightRenderNode,
	HighlightToken,
} from "@tanstack/highlight/core";
import { Effect, Match, Schema, Stream } from "effect";
import { css } from "@styled/css";
import { codeViewerStyles } from "@/features/paste-preview/styles/code";
import { highlighter, isHighlightSupported, toHighlightLanguage } from "@/libs/highlight";
import { normalizeLanguage } from "@/libs/language";
import type { PasteLanguage } from "@/libs/language";

const ShikiToken = Schema.Struct({
	text: Schema.String,
	color: Schema.optionalKey(Schema.String),
	fontStyle: Schema.Number,
});
const HighlightedCode = Schema.Struct({
	content: Schema.String,
	language: Schema.String,
	lines: Schema.Array(Schema.Array(ShikiToken)),
});
const Message = UiSchema.TaggedEnum({ Highlighted: HighlightedCode.fields });

type HighlightedToken = {
	text: string;
	color?: string;
	fontStyle: number;
};

type ShikiLanguage =
	| Exclude<PasteLanguage, "auto" | "c++" | "c#" | "env">
	| "cpp"
	| "csharp"
	| "dotenv";

function shikiLanguage(language: PasteLanguage): ShikiLanguage {
	return Match.value(language).pipe(
		Match.when("auto", () => "text"),
		Match.when("c++", () => "cpp"),
		Match.when("c#", () => "csharp"),
		Match.when("env", () => "dotenv"),
		Match.orElse((language) => language),
	) as ShikiLanguage;
}

const Highlight = Mount.makeStream(
	"HighlightPasteCode",
	{ args: { content: Schema.String, language: Schema.String } },
	(_node: HTMLDivElement, _args, changes) =>
		changes.pipe(
			Stream.switchMap(({ content, language }) =>
				Stream.fromEffect(
					Effect.tryPromise(async () => {
						const { codeToTokens } = await import("shiki");
						const { tokens } = await codeToTokens(content, {
							lang: shikiLanguage(normalizeLanguage(language)),
							theme: "github-light",
						});
						const lines = tokens.map((line) =>
							line.map((token) => {
								const highlighted: HighlightedToken = {
									text: token.content,
									fontStyle: Math.max(0, token.fontStyle ?? 0),
								};
								if (token.color !== undefined) highlighted.color = token.color;
								return highlighted;
							}),
						);
						return Message.Highlighted({ content, language, lines });
					}).pipe(Effect.orElseSucceed(() => Component.noop)),
				),
			),
		),
);

function tokenView<M>(h: Html.H<M>, node: HighlightRenderNode): View.Content<M> {
	if (node.type === "text") return h.text(node.value);
	return h.span
		.class(...node.classNames)
		.attrs(
			Object.fromEntries(
				Object.entries(node.data ?? {}).map(([key, value]) => [`data-${key}`, value]),
			),
		)
		.children(node.children.map((child) => tokenView(h, child)));
}

export function highlightedTokens<M>(
	h: Html.H<M>,
	tokens: ReadonlyArray<HighlightToken>,
	decorations: ReadonlyArray<HighlightDecoration> = [],
) {
	return renderTokens(tokens, { lineNumbers: true, decorations }).map((node) =>
		tokenView(h, node),
	);
}

function tanStackCode<M>(h: Html.H<M>, content: string, language: string) {
	const { tokens, lang } = highlighter.tokenize(content, { lang: toHighlightLanguage(language) });
	return h.pre
		.class("th-code", `th-code--${lang}`, "th-code--line-numbers")
		.attr("data-language", lang)
		.children(
			h.code.children(
				highlightedTokens(h, tokens),
				content.endsWith("\n") ? h.span.class("th-line") : null,
			),
		);
}

function shikiCode<M>(h: Html.H<M>, lines: (typeof HighlightedCode.Type)["lines"]) {
	return h.pre.class("shiki", "github-light").children(
		h.code.children(
			lines.map((line, index) =>
				h.span.class("line").children(
					line.map(({ text, color, fontStyle }) =>
						h.span
							.style({
								color,
								fontStyle: (fontStyle & 1) !== 0 ? "italic" : undefined,
								fontWeight: (fontStyle & 2) !== 0 ? "bold" : undefined,
								textDecoration: (fontStyle & 4) !== 0 ? "underline" : undefined,
							})
							.children(text),
					),
					index < lines.length - 1 ? "\n" : null,
				),
			),
		),
	);
}

export const CodePreview = Html.component({
	name: "CodePreview",
	props: Schema.Struct({
		content: Schema.String,
		language: Schema.String,
		showLineNumbers: Schema.optionalKey(Schema.Boolean),
		wrap: Schema.optionalKey(Schema.Boolean),
	}),
	model: Schema.NullOr(HighlightedCode),
	message: Message,
}).make({
	init: () => null,
	update: ($, { content, language, lines }) =>
		content === $.props.content && language === normalizeLanguage($.props.language)
			? { content, language, lines }
			: $.model,
	view: (h, highlighted) => {
		const { content, showLineNumbers = true, wrap = false } = h.props;
		const language = normalizeLanguage(h.props.language);
		const frame = h.div.class(css(codeViewerStyles)).attrs({
			"data-line-numbers": String(showLineNumbers),
			"data-wrap": String(wrap),
		});
		if (isHighlightSupported(language))
			return frame.children(h.lazy(tanStackCode, content, language));

		return frame
			.onMount(Highlight({ content, language }))
			.children(
				highlighted?.content === content && highlighted.language === language
					? h.lazy(shikiCode, highlighted.lines)
					: h.lazy(tanStackCode, content, "text"),
			);
	},
});

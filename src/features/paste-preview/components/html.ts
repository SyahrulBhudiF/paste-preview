import { Mount, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import DOMPurify from "dompurify";
import { Schema, Stream } from "effect";
import { htmlPreview } from "@/features/paste-preview/styles/html";

const styles = htmlPreview();
const Document = Schema.Struct({ content: Schema.String, sanitized: Schema.NullOr(Schema.String) });
const Message = UiSchema.TaggedEnum({ Sanitized: Document.fields });

const Sanitize = Mount.makeStream(
	"SanitizePasteHtml",
	{ args: { content: Schema.String } },
	(node: HTMLDivElement, _args, changes) => {
		const window = node.ownerDocument.defaultView;
		const purifier = window && DOMPurify(window);
		return Stream.map(changes, ({ content }) => ({
			content,
			sanitized: purifier?.isSupported
				? purifier.sanitize(content, {
						FORBID_TAGS: [
							"base",
							"embed",
							"form",
							"iframe",
							"link",
							"meta",
							"object",
							"script",
						],
						ALLOW_UNKNOWN_PROTOCOLS: false,
						WHOLE_DOCUMENT: true,
						RETURN_TRUSTED_TYPE: false,
					})
				: null,
		}));
	},
);

export const HtmlPreview = Html.component({
	name: "HtmlPreview",
	props: Schema.Struct({ content: Schema.String }),
	model: Schema.NullOr(Document),
	message: Message,
}).make({
	init: () => null,
	update: ($, { content, sanitized }) =>
		content === $.props.content ? { content, sanitized } : $.model,
	view: (h, document) => {
		const { content } = h.props;
		const sanitized = document?.content === content ? document.sanitized : null;
		return h.div
			.class(styles.frame)
			.onMount(Sanitize({ content }).pipe(Mount.map(Message.Sanitized)))
			.children(
				sanitized === null
					? h.div.class(styles.placeholder).children("HTML preview loads in the browser.")
					: h.iframe.class(styles.frame).attrs({
							title: "HTML preview sandbox",
							sandbox: "",
							srcdoc: sanitized,
						}),
			);
	},
});

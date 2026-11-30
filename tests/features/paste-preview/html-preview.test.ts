import { HtmlServer } from "@effect/ui/html";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { HtmlPreview } from "@/features/paste-preview/components/html";
import { PastePreview } from "@/features/paste-preview/components/preview";

describe("HtmlPreview", () => {
	it("renders a server-safe placeholder instead of sanitizing during SSR", async () => {
		const { html } = await Effect.runPromise(
			HtmlServer.renderToHtml(HtmlPreview, { content: "<h1>hi</h1>" }),
		);

		expect(html).toContain("HTML preview loads in the browser.");
		expect(html).not.toContain("<iframe");
		expect(html).not.toContain("<h1>");
	});
});

describe("PastePreview", () => {
	it("renders escaped HTML source using code options instead of an iframe", async () => {
		const { html } = await Effect.runPromise(
			HtmlServer.renderToHtml(PastePreview, {
				content: "<script>alert(1)</script>\n",
				language: "html",
				source: true,
				showLineNumbers: false,
				wrap: true,
			}),
		);

		expect(html).toContain("th-code--html");
		expect(html).toContain('data-line-numbers="false"');
		expect(html).toContain('data-wrap="true"');
		expect(html).not.toContain("<script");
		expect(html).not.toContain("<iframe");
	});

	it("offers the full preview even when truncation leaves only whitespace", async () => {
		const { html } = await Effect.runPromise(
			HtmlServer.renderToHtml(PastePreview, {
				content: "    long paste",
				language: "text",
				characterLimit: 4,
			}),
		);

		expect(html).toContain("Preview limited to the first 4 characters of 14.");
		expect(html).toContain("Show full preview");
		expect(html).not.toContain("long paste");
	});

	it("escapes raw Markdown HTML and filters unsafe links and images", async () => {
		const { html } = await Effect.runPromise(
			HtmlServer.renderToHtml(PastePreview, {
				content: [
					"# Heading",
					"[normal](https://example.com)",
					"[unsafe](javascript:alert%281%29)",
					"![unsafe](data:image/svg+xml,unsafe)",
					"<img src=x onerror=alert(1)>",
					"```js\nconst answer = 42;\n```",
				].join("\n\n"),
				language: "markdown",
			}),
		);

		expect(html).toContain("<h1>Heading</h1>");
		expect(html).toContain('href="https://example.com"');
		expect(html).toContain('rel="nofollow noopener noreferrer"');
		expect(html).not.toContain('href="javascript:');
		expect(html).not.toContain("<img");
		expect(html).toContain("tm-code--line-numbers");
		expect(html).toContain('aria-label="Copy code"');
	});
});

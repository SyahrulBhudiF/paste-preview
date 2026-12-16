import { HtmlLocator, HtmlPlay } from "@effect/ui/html/testing";
import { TestHost } from "@effect/ui/testing";
import { Effect, Layer } from "effect";
import { TestClock } from "effect/testing";
import { expect, it } from "vitest";
import { PasteClient, PasteClientError } from "@/features/paste-preview/paste-client";
import { PasteEditor } from "@/features/paste-preview/paste-editor";

it("preserves a failed draft, then shares it on a successful retry", () => {
	const url = "https://example.test/p/paste-test";
	const draft = "A draft that should survive a failed save";
	let failedOnce = false;
	const client = Layer.succeed(PasteClient, {
		create: ({ content }) =>
			Effect.suspend(() => {
				if (!failedOnce || content !== draft) {
					failedOnce = true;
					return Effect.fail(
						new PasteClientError({
							message: "Could not save paste.",
							operation: "create",
						}),
					);
				}
				return Effect.succeed({
					id: "paste-test",
					url,
					expiresAt: "2099-01-01T00:00:00.000Z",
				});
			}),
		unlock: () =>
			Effect.fail(
				new PasteClientError({ message: "Unexpected unlock", operation: "unlock" }),
			),
	});

	return Effect.gen(function* () {
		const play = yield* HtmlPlay.make(PasteEditor, {});
		const editor = HtmlLocator.label("Paste content");
		const save = HtmlLocator.role("button", { name: "Save & share" });
		const link = HtmlLocator.role("link", { name: url });
		yield* play.type(editor, draft);
		yield* play.click(save);
		yield* play.expect(HtmlLocator.role("alert")).toHaveText("Could not save paste.");
		yield* play.expect(link).toBeAbsent();
		yield* play.click(save);
		yield* play.expect(link).toHaveAttribute("href", url);
		yield* play.type(editor, "A different draft");
		yield* play.expect(link).toBeAbsent();
		yield* TestClock.adjust("500 millis");
		expect(play.root.model()).toMatchObject({
			draft: { content: "A different draft" },
			saved: { url },
		});
	}).pipe(
		Effect.scoped,
		Effect.provide([TestClock.layer(), TestHost.layer(), client]),
		Effect.runPromise,
	);
});

import { HtmlServer } from "@effect/ui/html";
import { HtmlLocator, HtmlPlay } from "@effect/ui/html/testing";
import { Locator, TestHost } from "@effect/ui/testing";
import { Effect, Layer } from "effect";
import { expect, it } from "vitest";
import { PasteClient, PasteClientError } from "@/features/paste-preview/paste-client";
import { SharedPaste } from "@/features/paste-preview/paste-id";
import type { PublicPaste } from "@/infrastructure/schemas/paste";

const unlocked: PublicPaste = {
	id: "test-paste",
	title: "Private title",
	content: "Only after a successful unlock.",
	language: "markdown",
	detectedLanguage: "markdown",
	createdAt: "2026-01-01T00:00:00.000Z",
	expiresAt: "2099-01-01T00:00:00.000Z",
};
const props = {
	id: unlocked.id,
	paste: { status: "locked", expiresAt: unlocked.expiresAt },
} as const;
const correctPassword = "correct-password";
const pasteClient = Layer.succeed(PasteClient, {
	create: () =>
		Effect.fail(
			new PasteClientError({ message: "Unexpected create request", operation: "create" }),
		),
	unlock: ({ id, password }) =>
		Effect.succeed(
			id === unlocked.id && password === correctPassword
				? { status: "unlocked", paste: unlocked }
				: { status: "invalid" },
		),
});

it("keeps paste data out of locked server markup and hydration state", async () => {
	const { html, state } = await HtmlServer.renderToHtml(SharedPaste, props, {
		includeProps: true,
	}).pipe(Effect.provide(pasteClient), Effect.runPromise);
	expect(html).toContain("This paste is password-protected");
	expect(html).not.toContain(unlocked.content);
	expect(html).not.toContain(unlocked.title);
	expect(JSON.stringify(state)).not.toContain(unlocked.content);
	expect(JSON.stringify(state)).not.toContain(unlocked.title);
});

it("keeps a paste locked after a wrong password and reveals it after a correct retry", () =>
	Effect.gen(function* () {
		const play = yield* HtmlPlay.make(SharedPaste, props);
		const password = HtmlLocator.label("Password");
		const submit = (value: string) =>
			play.fire(Locator.tag("form"), "submit", {
				fields: { password: value },
				entries: [["password", value]],
			});
		const content = Locator.text(unlocked.content);
		const error = HtmlLocator.role("alert");

		yield* play.expect(content).toBeAbsent();
		yield* play.expect(password).toExist();
		yield* submit("wrong-password");
		yield* play.expect(error).toHaveText("Paste not found or password incorrect.");
		yield* play.expect(content).toBeAbsent();

		yield* submit(correctPassword);
		yield* play.expect(error).toBeAbsent();
		yield* play.expect(password).toBeAbsent();
		yield* play.expect(content).toExist();
		yield* play.expect(HtmlLocator.role("status")).toHaveText("Paste unlocked");
		expect(JSON.stringify(play.root.log())).not.toContain(correctPassword);
	}).pipe(
		Effect.scoped,
		Effect.provide(TestHost.layer()),
		Effect.provide(pasteClient),
		Effect.runPromise,
	));

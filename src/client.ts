import type { Renderer } from "effect/ui";
import { HtmlHydrate } from "effect/ui/html";
import { Effect } from "effect";
import { App } from "@/app";
import "github-markdown-css/github-markdown-light.css";
import "@/styles/app.css";
import { highlightThemeCss } from "@/libs/highlight";

const container = document.getElementById("app");
const state = document.getElementById("state")?.textContent;

if (container && state) {
	const theme = document.createElement("style");
	theme.textContent = highlightThemeCss;
	document.head.appendChild(theme);
	Effect.runFork(
		Effect.gen(function* () {
			const snapshot: Renderer.State = JSON.parse(state);
			const root = yield* HtmlHydrate.hydrateEffect(
				App,
				HtmlHydrate.decodeProps(App, snapshot),
				container,
				snapshot,
			);
			yield* root.adopted;
			return yield* Effect.never;
		}).pipe(Effect.scoped),
	);
}

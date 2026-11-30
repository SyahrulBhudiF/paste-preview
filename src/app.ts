import { Component } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Schema } from "effect";
import { buttonRecipe } from "@/components/ui/button.styles";
import { PasteEditor } from "@/features/paste-preview/paste-editor";
import { SharedPaste } from "@/features/paste-preview/paste-id";
import { PasteClient } from "@/features/paste-preview/paste-client";
import { PasteReadResultSchema } from "@/infrastructure/schemas/paste";
import { statusPage } from "./app.styles";

const status = statusPage();

export const App = Html.component({
	name: "PastePreviewApp",
	props: Schema.Struct({
		page: Schema.Union([
			Schema.TaggedStruct("Editor", {}),
			Schema.TaggedStruct("Shared", { id: Schema.String, paste: PasteReadResultSchema }),
			Schema.TaggedStruct("NotFound", {}),
			Schema.TaggedStruct("Error", {}),
		]),
	}),
	model: Schema.Null,
	message: Schema.Never,
})
	.make({
		init: () => null,
		update: ($) => $.model,
		view: (h) => {
			const { page } = h.props;
			if (page._tag === "Editor") return PasteEditor(h, {});
			if (page._tag === "Shared") return SharedPaste(h, { props: page });
			const missing = page._tag === "NotFound";
			return h.main
				.class(status.main)
				.children(
					h.div
						.class(status.container)
						.children(
							h.section
								.class(status.section)
								.children(
									h.div
										.class(status.content)
										.children(
											h.p
												.class(status.eyebrow)
												.children(
													missing
														? "404 · Preview unavailable"
														: "Error · Something broke",
												),
											h.h1
												.class(status.title)
												.children(
													missing
														? "Page not found."
														: "Could not load this page.",
												),
											h.p
												.class(status.description)
												.children(
													missing
														? "This link may be wrong, deleted, or past its expiry window."
														: "Try again, or go back to the editor.",
												),
											h.div
												.class(status.actions)
												.children(
													h.a
														.class(buttonRecipe())
														.attr("href", "/")
														.children("Back to editor"),
												),
										),
								),
						),
				);
		},
	})
	.pipe(Component.provide(PasteClient.layer));

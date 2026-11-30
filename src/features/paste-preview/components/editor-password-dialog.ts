import type { Html } from "@effect/ui/html";
import { Dialog } from "@effect/ui-kit";
import { Redacted } from "effect";
import { buttonRecipe } from "@/components/ui/button.styles";
import { dialogRecipe } from "@/components/ui/dialog.styles";
import { PasteEditorMessage, type PasteEditorModel } from "../editor/schema";

const styles = dialogRecipe();

export const EditorPasswordDialog = (h: Html.H<PasteEditorMessage>, model: PasteEditorModel) => {
	const enabled = Boolean(Redacted.value(model.password));
	return Dialog(h, {
		props: { open: model.passwordOpen },
		onEmit: {
			RequestedOpen: () => PasteEditorMessage.RequestedOpenPasswordDialog(),
			RequestedClose: () => PasteEditorMessage.RequestedClosePasswordDialog(),
			Settled: () => undefined,
		},
		view: (dialog) =>
			h.div(
				dialog
					.trigger(
						h.button
							.class(
								buttonRecipe({
									size: "sm",
									variant: enabled ? "secondary" : "outline",
								}),
							)
							.disabled(model.saving),
					)
					.children(enabled ? "Password on" : "Add password"),
				dialog.portal(h.div)?.children(
					dialog.backdrop(h.div.class(styles.backdrop)),
					dialog.popup(h.div.class(styles.popup)).children(
						h.div
							.class(styles.header)
							.children(
								dialog
									.title(h.h2.class(styles.title))
									.children("Password-protect paste"),
								dialog
									.description(h.p.class(styles.description))
									.children(
										"Readers need this password to open the paste. Share it separately from the link. The password is an access gate, not encryption.",
									),
							),
						h.form
							.class(styles.form)
							.attr("method", "post")
							.on("submit", ({ fields }) =>
								PasteEditorMessage.SubmittedPassword({
									password: Redacted.make(fields.password ?? ""),
									confirmation: Redacted.make(fields.confirmation ?? ""),
								}),
							)
							.children(
								h.label.class(styles.label).children(
									h.span("Password"),
									dialog.initialFocus(
										h.input.class(styles.input).attrs({
											name: "password",
											type: "password",
											autocomplete: "new-password",
											maxlength: "128",
											placeholder: "At least 8 characters",
										}),
									),
								),
								h.label.class(styles.label).children(
									h.span("Confirm password"),
									h.input.class(styles.input).attrs({
										name: "confirmation",
										type: "password",
										autocomplete: "new-password",
										maxlength: "128",
										placeholder: "Re-enter password",
									}),
								),
								model.passwordError &&
									h.p
										.class(styles.error)
										.attr("role", "alert")
										.children(model.passwordError),
								h.div.class(styles.actions).children(
									dialog
										.close(h.button.class(buttonRecipe({ variant: "ghost" })))
										.children("Cancel"),
									enabled &&
										h.button
											.class(buttonRecipe({ variant: "outline" }))
											.attr("type", "button")
											.on(
												"click",
												PasteEditorMessage.SubmittedPassword({
													password: Redacted.make(""),
													confirmation: Redacted.make(""),
												}),
											)
											.children("Remove password"),
									h.button
										.class(buttonRecipe())
										.attr("type", "submit")
										.children("Set password"),
								),
							),
					),
				),
			),
	});
};

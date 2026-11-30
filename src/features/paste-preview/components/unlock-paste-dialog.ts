import type { Html } from "@effect/ui/html";
import { Dialog } from "@effect/ui-kit";
import { Redacted } from "effect";
import { buttonRecipe } from "@/components/ui/button.styles";
import { dialogRecipe } from "@/components/ui/dialog.styles";
import { formatExpiry } from "@/libs/utils/time";
import { type SharedPasteModel, SharedPasteMessage } from "../shared-paste/schema";
import { pasteWorkspace } from "../styles/paste-workspace";
import { workspaceChrome } from "../styles/workspace";

const styles = dialogRecipe();
const floating = workspaceChrome({ statusFloating: true });
const workspace = pasteWorkspace();

export const UnlockPasteDialog = (
	h: Html.H<SharedPasteMessage>,
	model: SharedPasteModel,
	expiresAt: string,
) =>
	Dialog(h, {
		props: { open: model.unlockOpen },
		onEmit: {
			RequestedOpen: () => SharedPasteMessage.RequestedOpenUnlockDialog(),
			RequestedClose: () => SharedPasteMessage.RequestedCloseUnlockDialog(),
			Settled: () => undefined,
		},
		view: (dialog) =>
			h.section.class(workspace.lockedRoot).children(
				h.h2.class(workspace.lockedTitle).children("This paste is password-protected"),
				h.p
					.class(workspace.lockedDescription)
					.children(
						"Enter the password shared by the paste’s creator to view its contents.",
					),
				dialog.trigger(h.button.class(buttonRecipe())).children("Enter password"),
				!model.unlockOpen &&
					h.footer.class(floating.status).children(h.span(formatExpiry(expiresAt))),
				dialog.portal(h.div)?.children(
					dialog.backdrop(h.div.class(styles.backdrop)),
					dialog.popup(h.div.class(styles.popup)).children(
						h.div
							.class(styles.header)
							.children(
								dialog
									.title(h.h2.class(styles.title))
									.children("Password-protected paste"),
								dialog
									.description(h.p.class(styles.description))
									.children("Enter the password to unlock and view this paste."),
								h.p.class(styles.hint).children(formatExpiry(expiresAt)),
							),
						h.form
							.class(styles.form)
							.attr("method", "post")
							.on("submit", ({ fields }) =>
								SharedPasteMessage.SubmittedPassword({
									password: Redacted.make(fields.password ?? ""),
								}),
							)
							.children(
								h.label.class(styles.label).children(
									h.span("Password"),
									dialog.initialFocus(
										h.input
											.class(styles.input)
											.attrs({
												name: "password",
												type: "password",
												autocomplete: "current-password",
												maxlength: "128",
												placeholder: "Paste password",
											})
											.attr("required", ""),
									),
								),
								model.error &&
									h.p
										.class(styles.error)
										.attr("role", "alert")
										.children(model.error),
								h.div.class(styles.actions).children(
									dialog
										.close(
											h.button
												.class(buttonRecipe({ variant: "ghost" }))
												.disabled(model.unlocking),
										)
										.children("Cancel"),
									h.button
										.class(buttonRecipe())
										.attr("type", "submit")
										.disabled(model.unlocking)
										.children(model.unlocking ? "Checking..." : "Unlock paste"),
								),
							),
					),
				),
			),
	});

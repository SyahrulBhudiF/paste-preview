import { css } from "@styled/css";
import { buttonRecipe } from "@/components/ui/button.styles";
import { PasteLanguages } from "@/libs/language";
import { SharedPasteWorkspace } from "../components/shared-paste-workspace";
import { UnlockPasteDialog } from "../components/unlock-paste-dialog";
import { newPasteLinkStyles, pageMainStyles, pageTitleStyles } from "../styles/paste-id";
import { workspaceChrome } from "../styles/workspace";
import { getVisiblePaste, SharedPasteDefinition } from "./schema";

const chrome = workspaceChrome();

export const SharedPasteView = SharedPasteDefinition.view((h, model) => {
	const result = h.props.paste;
	const paste = getVisiblePaste(result, model.unlocked);
	const language = paste && (paste.language === "auto" ? paste.detectedLanguage : paste.language);
	const title =
		paste && language
			? paste.title ||
				PasteLanguages.find(({ value }) => value === language)?.label ||
				language
			: "Password protected paste";

	return h.main.class(css(pageMainStyles)).children(
		h.header.class(chrome.header).children(
			h.a.class(chrome.wordmark).attr("href", "/").children("paste", h.span("/"), "preview"),
			h.h1.class(css(pageTitleStyles)).children(title),
			h.a
				.class(buttonRecipe({ size: "sm" }), css(newPasteLinkStyles))
				.attr("href", "/")
				.children("New paste"),
		),
		paste && language
			? SharedPasteWorkspace(h, model, paste, language)
			: result.status === "locked" && UnlockPasteDialog(h, model, result.expiresAt),
	);
});

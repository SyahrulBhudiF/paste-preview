import { Component } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { initPasteEditor, PasteEditorMessage, PasteEditorModel } from "./editor/schema";
import { SavePaste, updatePasteEditor } from "./editor/update";
import { PasteEditorView } from "./editor/view";

export const PasteEditor = Html.component({
	name: "PasteEditor",
	model: PasteEditorModel,
	message: PasteEditorMessage,
})
	.make({
		init: initPasteEditor,
		update: updatePasteEditor,
		view: PasteEditorView,
	})
	.pipe(Component.provide(SavePaste.layer));

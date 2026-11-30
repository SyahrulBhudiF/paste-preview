import { Component } from "@effect/ui";
import { UnlockPaste } from "./shared-paste/commands";
import { SharedPasteDefinition } from "./shared-paste/schema";
import { initSharedPaste, updateSharedPaste } from "./shared-paste/update";
import { SharedPasteView } from "./shared-paste/view";

export const SharedPaste = SharedPasteDefinition.make({
	init: initSharedPaste,
	update: updateSharedPaste,
	view: SharedPasteView,
}).pipe(Component.provide(UnlockPaste.layer));

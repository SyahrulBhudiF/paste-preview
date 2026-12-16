import { Command, type Component, Mount } from "@effect/ui";
import { Effect, Match, Redacted, Schema } from "effect";
import { normalizeLanguage } from "@/libs/language";
import {
	DefaultPasteExpiry,
	MaxPasteContentLength,
	parsePasteDraft,
	serializePasteDraft,
} from "@/libs/schemas/paste";
import { CopyText } from "../components/copy-text";
import { PasteClient } from "../paste-client";
import { toCreatePasteInput, toSavedPaste } from "../paste-commands";
import {
	EditorDraft,
	emptyDraft,
	Password,
	PasteEditorMessage,
	type PasteEditorModel,
} from "./schema";

const DraftKey = "paste-preview:draft";

export const RestoreDraft = Mount.make("RestoreDraft", {}, (_node: HTMLElement) =>
	Effect.try(() => {
		const raw = localStorage.getItem(DraftKey);
		if (!raw) return null;
		const draft = parsePasteDraft(JSON.parse(raw));
		return {
			content: draft.content ?? emptyDraft.content,
			title: draft.title ?? emptyDraft.title,
			language: normalizeLanguage(draft.language ?? "auto"),
			expiresIn: draft.expiresIn ?? DefaultPasteExpiry,
		};
	}).pipe(Effect.orElseSucceed(() => null)),
);

const WriteDraft = Command.make(
	"WriteDraft",
	{ args: { draft: Schema.NullOr(EditorDraft) }, mode: "switch" },
	({ draft }) =>
		(draft
			? Effect.sleep("500 millis").pipe(
					Effect.andThen(
						Effect.try(() =>
							localStorage.setItem(DraftKey, serializePasteDraft(draft)),
						),
					),
				)
			: Effect.try(() => localStorage.removeItem(DraftKey))
		).pipe(Effect.ignore),
);

const RefreshPreview = Command.make(
	"RefreshPreview",
	{ args: { value: Schema.String }, mode: "switch" },
	({ value }) =>
		Effect.sleep("150 millis").pipe(
			Effect.as(PasteEditorMessage.CompletedRefreshPreview({ value })),
		),
);

export class SavePaste extends Command.Service<SavePaste>()("editor/SavePaste", {
	args: { draft: EditorDraft, password: Password },
	success: PasteEditorMessage,
}) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const client = yield* PasteClient;
			return ({ draft, password }) => {
				const input = toCreatePasteInput({ ...draft, password: Redacted.value(password) });
				return client.create(input).pipe(
					Effect.match({
						onSuccess: ({ url }) =>
							PasteEditorMessage.SucceededSavePaste({
								saved: toSavedPaste(input, url),
							}),
						onFailure: (error) =>
							PasteEditorMessage.FailedSavePaste({ message: error.message }),
					}),
				);
			};
		}),
	);
}

export const updatePasteEditor = (
	$: Component.Update<PasteEditorModel, PasteEditorMessage, never, {}>,
	message: PasteEditorMessage,
) => {
	const model = $.model;
	const writeDraft = (draft: EditorDraft | null) =>
		WriteDraft.make({ draft }).pipe(Command.asNoop);
	const edit = (draft: EditorDraft) =>
		$.evolve({ draft, changed: true, error: "", feedback: "" }).run(writeDraft(draft));
	const copy = (text: string, success: string) =>
		$.run(
			CopyText.make({ text, success }).pipe(
				Command.map((value) => PasteEditorMessage.CompletedCopyText({ message: value })),
			),
		);
	return Match.valueTags(message, {
		CompletedRestoreDraft: (message) =>
			message.draft && !model.changed
				? $.evolve({ draft: message.draft, previewContent: message.draft.content })
				: model,
		EditedContent: (message) =>
			model.saving
				? model
				: edit({
						...model.draft,
						content: message.value,
						language: message.value.trim() ? model.draft.language : "auto",
					}).run(RefreshPreview.make({ value: message.value })),
		EditedTitle: (message) =>
			model.saving ? model : edit({ ...model.draft, title: message.value }),
		SelectedExpiry: (message) =>
			model.saving ? model : edit({ ...model.draft, expiresIn: message.value }),
		PickedLanguage: (message) =>
			model.saving ? model : edit({ ...model.draft, language: message.value }),
		CompletedRefreshPreview: (message) => $.evolve({ previewContent: message.value }),
		ClickedSourcePane: () => $.evolve({ pane: "editor" }),
		ClickedPreviewPane: () => $.evolve({ pane: "preview" }),
		ToggledLines: () => (model.wrap ? model : $.evolve({ lines: !model.lines })),
		ToggledWrap: () => $.evolve({ wrap: !model.wrap, lines: model.wrap && model.lines }),
		ScrolledEditor: (message) => $.evolve({ scrollTop: message.top }),
		RequestedOpenPasswordDialog: () => $.evolve({ passwordOpen: true }),
		RequestedClosePasswordDialog: () => $.evolve({ passwordOpen: false, passwordError: "" }),
		SubmittedPassword: (message) => {
			const password = Redacted.value(message.password);
			if (password !== Redacted.value(message.confirmation))
				return $.evolve({ passwordError: "Passwords do not match." });
			if (password && password.length < 8)
				return $.evolve({ passwordError: "Use at least 8 characters." });
			if (password.length > 128)
				return $.evolve({ passwordError: "Use no more than 128 characters." });
			return $.evolve({
				password: message.password,
				passwordOpen: false,
				passwordError: "",
				saved: null,
			});
		},
		ClickedSave: () => {
			if (model.saving || !model.draft.content.trim()) return model;
			if (model.draft.content.length > MaxPasteContentLength)
				return $.evolve({ error: "Paste is too long." });
			return $.evolve({ saving: true, error: "", feedback: "" }).run(
				SavePaste.make({ draft: model.draft, password: model.password }),
			);
		},
		SucceededSavePaste: (message) =>
			$.evolve({
				saved: message.saved,
				password: Redacted.make(""),
				saving: false,
				feedback: "Paste saved",
			}).run(writeDraft(null)),
		FailedSavePaste: (message) => $.evolve({ saving: false, error: message.message }),
		ClickedCopySource: () => copy(model.draft.content, "Source copied"),
		ClickedCopyLink: (message) => copy(message.url, "Link copied"),
		CompletedCopyText: (message) => $.evolve({ feedback: message.message }),
	});
};

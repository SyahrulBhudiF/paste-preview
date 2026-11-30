import { UiSchema } from "@effect/ui";
import { Redacted, Schema } from "effect";
import { DefaultPasteExpiry, PasteExpirySchema, PasteLanguageSchema } from "@/libs/schemas/paste";

export const EditorDraft = Schema.Struct({
	content: Schema.String,
	language: PasteLanguageSchema,
	title: Schema.String,
	expiresIn: PasteExpirySchema,
});
export type EditorDraft = typeof EditorDraft.Type;
const SavedPaste = Schema.Struct({
	...EditorDraft.fields,
	url: Schema.String,
	passwordProtected: Schema.Boolean,
});
export const Password = Schema.Redacted(Schema.String);

export const PasteEditorMessage = UiSchema.TaggedEnum({
	CompletedRestoreDraft: { draft: Schema.NullOr(EditorDraft) },
	EditedContent: { value: Schema.String },
	EditedTitle: { value: Schema.String },
	SelectedExpiry: { value: PasteExpirySchema },
	PickedLanguage: { value: PasteLanguageSchema },
	CompletedRefreshPreview: { value: Schema.String },
	ClickedSourcePane: {},
	ClickedPreviewPane: {},
	ToggledLines: {},
	ToggledWrap: {},
	ScrolledEditor: { top: Schema.Number },
	RequestedOpenPasswordDialog: {},
	RequestedClosePasswordDialog: {},
	SubmittedPassword: { password: Password, confirmation: Password },
	ClickedSave: {},
	SucceededSavePaste: { saved: SavedPaste },
	FailedSavePaste: { message: Schema.String },
	ClickedCopySource: {},
	ClickedCopyLink: { url: Schema.String },
	CompletedCopyText: { message: Schema.String },
});
export type PasteEditorMessage = typeof PasteEditorMessage.Type;

export const PasteEditorModel = Schema.Struct({
	draft: EditorDraft,
	previewContent: Schema.String,
	changed: Schema.Boolean,
	password: Password,
	passwordOpen: Schema.Boolean,
	passwordError: Schema.String,
	saved: Schema.NullOr(SavedPaste),
	saving: Schema.Boolean,
	pane: Schema.Literals(["editor", "preview"]),
	lines: Schema.Boolean,
	wrap: Schema.Boolean,
	scrollTop: Schema.Number,
	feedback: Schema.String,
	error: Schema.String,
});
export type PasteEditorModel = typeof PasteEditorModel.Type;

export const emptyDraft: EditorDraft = {
	content: "",
	language: "auto",
	title: "",
	expiresIn: DefaultPasteExpiry,
};

export const initPasteEditor = (): PasteEditorModel => ({
	draft: emptyDraft,
	previewContent: "",
	changed: false,
	password: Redacted.make(""),
	passwordOpen: false,
	passwordError: "",
	saved: null,
	saving: false,
	pane: "editor",
	lines: true,
	wrap: false,
	scrollTop: 0,
	feedback: "",
	error: "",
});

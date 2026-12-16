import { Schema } from "effect";

export const PasteLanguageValues = [
	"auto",
	"text",
	"markdown",
	"log",
	"diff",
	"env",
	"ini",
	"toml",
	"yaml",
	"json",
	"xml",
	"html",
	"css",
	"scss",
	"less",
	"javascript",
	"typescript",
	"jsx",
	"tsx",
	"vue",
	"astro",
	"svelte",
	"graphql",
	"http",
	"bash",
	"powershell",
	"dockerfile",
	"nginx",
	"terraform",
	"makefile",
	"sql",
	"go",
	"rust",
	"python",
	"php",
	"ruby",
	"java",
	"kotlin",
	"swift",
	"scala",
	"lua",
	"perl",
	"nix",
	"haskell",
	"zig",
	"c",
	"c++",
	"c#",
] as const;

export const PasteLanguageSchema = Schema.Literals(PasteLanguageValues);
export type PasteLanguage = (typeof PasteLanguageValues)[number];

export const PasteExpiryValues = ["1h", "1d", "7d", "30d"] as const;
export const PasteExpirySchema = Schema.Literals(PasteExpiryValues);
export type PasteExpiry = (typeof PasteExpiryValues)[number];
export const DefaultPasteExpiry: PasteExpiry = "7d";

const PasteExpiryLabels: Record<PasteExpiry, string> = {
	"1h": "1 hour",
	"1d": "1 day",
	"7d": "7 days",
	"30d": "30 days",
};

export const PasteExpiryOptions: Array<{ value: PasteExpiry; label: string }> =
	PasteExpiryValues.map((value) => ({ value, label: PasteExpiryLabels[value] }));

const PasteDraftSchema = Schema.Struct({
	content: Schema.optional(Schema.String),
	language: Schema.optional(Schema.String),
	title: Schema.optional(Schema.String),
	expiresIn: Schema.optional(PasteExpirySchema),
});

export type PasteDraft = Schema.Schema.Type<typeof PasteDraftSchema>;

export const parsePasteDraft = Schema.decodeUnknownSync(PasteDraftSchema);
export const serializePasteDraft = (draft: PasteDraft): string => JSON.stringify(draft);

export const MaxPasteContentLength = 200_000;

const PasteContentSchema = Schema.String.check(
	Schema.isMinLength(1, { message: "Paste content is required." }),
	Schema.isMaxLength(MaxPasteContentLength, {
		message: `Paste is too long. The limit is ${MaxPasteContentLength.toLocaleString()} characters.`,
	}),
	Schema.isPattern(/\S/, { message: "Paste content is required." }),
);

const PasteTitleSchema = Schema.String.check(
	Schema.isMaxLength(120, { message: "The title must be 120 characters or fewer." }),
);

const PastePasswordSchema = Schema.String.check(
	Schema.isMinLength(8, { message: "The password must be at least 8 characters." }),
	Schema.isMaxLength(128, { message: "The password must be 128 characters or fewer." }),
);

const PasteFormPasswordSchema = Schema.String.check(
	Schema.isMaxLength(128, { message: "The password must be 128 characters or fewer." }),
	Schema.isPattern(/^$|^.{8,}$/, { message: "The password must be at least 8 characters." }),
);

const PasteFormSchema = Schema.Struct({
	content: PasteContentSchema,
	language: PasteLanguageSchema,
	title: PasteTitleSchema,
	expiresIn: PasteExpirySchema,
	password: PasteFormPasswordSchema,
});

export type PasteFormValues = Schema.Schema.Type<typeof PasteFormSchema>;

export const PasteFormStandardSchema = Schema.toStandardSchemaV1(PasteFormSchema);

export const CreatePasteInputSchema = Schema.Struct({
	content: PasteContentSchema,
	language: PasteLanguageSchema,
	detectedLanguage: Schema.optional(PasteLanguageSchema),
	title: Schema.optional(PasteTitleSchema),
	expiresIn: Schema.optional(PasteExpirySchema),
	password: Schema.optional(PastePasswordSchema),
});

export type CreatePasteInput = Schema.Schema.Type<typeof CreatePasteInputSchema>;

export const GetPasteInputSchema = Schema.Struct({
	id: Schema.String.check(Schema.isMinLength(4), Schema.isMaxLength(64)),
});

export type GetPasteInput = Schema.Schema.Type<typeof GetPasteInputSchema>;

export const UnlockPastePayloadSchema = Schema.Struct({
	password: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(128)),
});

const UnlockPasteInputSchema = Schema.Struct({
	id: GetPasteInputSchema.fields.id,
	password: UnlockPastePayloadSchema.fields.password,
});

export type UnlockPasteInput = Schema.Schema.Type<typeof UnlockPasteInputSchema>;

export const parseCreatePasteInput = Schema.decodeUnknownSync(CreatePasteInputSchema);
export const parseGetPasteInput = Schema.decodeUnknownSync(GetPasteInputSchema);
export const parseUnlockPasteInput = Schema.decodeUnknownSync(UnlockPasteInputSchema);

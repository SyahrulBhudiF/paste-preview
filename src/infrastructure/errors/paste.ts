import { Schema } from "effect";

export class PasteNotFoundError extends Schema.TaggedError<PasteNotFoundError>()(
	"PasteNotFoundError",
	{
		message: Schema.String,
		pasteId: Schema.String,
	},
) {}

export const PasteStorageOperationSchema = Schema.Literals([
	"create",
	"getById",
	"unlock",
	"hash-password",
	"verify-password",
	"ip-rate-limit",
	"unlock-rate-limit",
]);
export type PasteStorageOperation = typeof PasteStorageOperationSchema.Type;

export class PasteStorageError extends Schema.TaggedError<PasteStorageError>()(
	"PasteStorageError",
	{
		message: Schema.String,
		operation: PasteStorageOperationSchema,
	},
) {}

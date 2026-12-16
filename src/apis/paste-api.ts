import { Schema } from "effect";
import {
	HttpApi,
	HttpApiEndpoint,
	HttpApiGroup,
	HttpApiMiddleware,
	HttpApiSchema,
} from "effect/http-api";
import { PasteStorageError } from "@/infrastructure/errors/paste";
import {
	CreatedPasteSchema,
	PasteReadResultSchema,
	PasteUnlockResultSchema,
} from "@/infrastructure/schemas/paste";
import {
	CreatePasteInputSchema,
	GetPasteInputSchema,
	UnlockPastePayloadSchema,
} from "@/libs/schemas/paste";

export class PasteIpRateLimitError extends Schema.TaggedError<PasteIpRateLimitError>()(
	"PasteIpRateLimitError",
	{ message: Schema.String },
	{ httpApiStatus: 429 },
) {}

const StorageFailure = PasteStorageError.pipe(HttpApiSchema.status(500));

export class PasteIpRateLimit extends HttpApiMiddleware.Service<PasteIpRateLimit>()(
	"paste-preview/apis/PasteIpRateLimit",
	{ error: [PasteIpRateLimitError, StorageFailure] },
) {}

const Pastes = HttpApiGroup.make("pastes").add(
	HttpApiEndpoint.post("create", "/api/pastes", {
		payload: CreatePasteInputSchema,
		success: CreatedPasteSchema,
		error: StorageFailure,
	}).middleware(PasteIpRateLimit),
	HttpApiEndpoint.get("get", "/api/pastes/:id", {
		params: GetPasteInputSchema,
		success: Schema.NullOr(PasteReadResultSchema),
		error: StorageFailure,
	}),
	HttpApiEndpoint.post("unlock", "/api/pastes/:id/unlock", {
		params: GetPasteInputSchema,
		payload: UnlockPastePayloadSchema,
		success: PasteUnlockResultSchema,
		error: StorageFailure,
	}).middleware(PasteIpRateLimit),
);

export const PasteApi = HttpApi.make("PasteApi")
	.add(Pastes)
	.middleware(HttpApiMiddleware.ProblemDetails);

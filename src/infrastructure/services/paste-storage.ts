import { Context, DateTime, Effect, Layer, Schema } from "effect";
import { nanoid } from "nanoid";
import { PasteExpirySeconds } from "@/infrastructure/config/paste";
import { createPasswordVerifier } from "@/infrastructure/crypto/password";
import { PasteNotFoundError, PasteStorageError } from "@/infrastructure/errors/paste";
import { createPasteRecord, isExpired, toCreatedPaste } from "@/infrastructure/paste/records";
import { unlockStoredPaste } from "@/infrastructure/services/paste-unlock";
import { PasteRateLimit } from "@/infrastructure/services/paste-rate-limit";
import {
	DefaultPasteExpiry,
	type CreatePasteInput,
	type UnlockPasteInput,
} from "@/libs/schemas/paste";
import {
	StoredPasteSchema,
	type CreatedPaste,
	type PasteUnlockResult,
	type StoredPaste,
} from "@/infrastructure/schemas/paste";

export interface PasteStorageServiceContract {
	readonly create: (
		input: CreatePasteInput,
		origin: string,
	) => Effect.Effect<CreatedPaste, PasteStorageError>;
	readonly getById: (
		id: string,
	) => Effect.Effect<StoredPaste, PasteNotFoundError | PasteStorageError>;
	readonly unlock: (
		input: UnlockPasteInput,
	) => Effect.Effect<PasteUnlockResult, PasteStorageError>;
}

export interface KeyValueStoreBinding {
	get(key: string): Promise<string | null>;
	put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
	delete(key: string): Promise<void>;
}

const pasteKey = (id: string) => `paste:${id}`;
const DevPasteStore = new Map<string, string>();

export class PasteStorageService extends Context.Service<
	PasteStorageService,
	PasteStorageServiceContract
>()("paste-preview/infrastructure/services/PasteStorageService") {
	static readonly layer = (
		store?: KeyValueStoreBinding,
	): Layer.Layer<PasteStorageService, never, PasteRateLimit> =>
		Layer.effect(
			PasteStorageService,
			Effect.gen(function* () {
				const rateLimit = yield* PasteRateLimit;

				const readStoredValue = Effect.fn("PasteStorageService.readStoredValue")(function* (
					key: string,
				) {
					return yield* Effect.tryPromise({
						try: () =>
							store
								? store.get(key)
								: Promise.resolve(DevPasteStore.get(key) ?? null),
						catch: () =>
							new PasteStorageError({
								message: "Could not read paste.",
								operation: "getById",
							}),
					});
				});

				const writeStoredValue = Effect.fn("PasteStorageService.writeStoredValue")(
					function* (key: string, value: string, expirationTtl: number) {
						yield* Effect.tryPromise({
							try: () => {
								if (store) return store.put(key, value, { expirationTtl });
								DevPasteStore.set(key, value);
								return Promise.resolve();
							},
							catch: () =>
								new PasteStorageError({
									message: "Could not save paste.",
									operation: "create",
								}),
						});
					},
				);

				const create = Effect.fn("PasteStorageService.create")(function* (
					input: CreatePasteInput,
					origin: string,
				) {
					const now = yield* DateTime.now;
					const expiresIn = input.expiresIn ?? DefaultPasteExpiry;
					const expirationTtl = PasteExpirySeconds[expiresIn];
					const password = input.password;
					const passwordVerifier = password
						? yield* Effect.tryPromise({
								try: () => createPasswordVerifier(password),
								catch: () =>
									new PasteStorageError({
										message: "Could not protect the paste with a password.",
										operation: "hash-password",
									}),
							})
						: undefined;
					const paste = createPasteRecord(input, {
						id: nanoid(10),
						now,
						...(passwordVerifier && { passwordVerifier }),
					});

					yield* writeStoredValue(
						pasteKey(paste.id),
						JSON.stringify(paste),
						expirationTtl,
					);
					return toCreatedPaste(paste, origin);
				});

				const getById = Effect.fn("PasteStorageService.getById")(function* (id: string) {
					const key = pasteKey(id);
					const value = yield* readStoredValue(key);
					if (value === null) {
						return yield* new PasteNotFoundError({
							message: "Paste not found or expired.",
							pasteId: id,
						});
					}

					const parsed = yield* Effect.try({
						try: () => Schema.decodeUnknownSync(StoredPasteSchema)(JSON.parse(value)),
						catch: () =>
							new PasteStorageError({
								message: "Could not decode the stored paste.",
								operation: "getById",
							}),
					});
					const now = yield* DateTime.now;
					if (isExpired(parsed, now)) {
						if (!store) DevPasteStore.delete(key);
						return yield* new PasteNotFoundError({
							message: "Paste not found or expired.",
							pasteId: id,
						});
					}
					return parsed;
				});

				const unlock = Effect.fn("PasteStorageService.unlock")(function* (
					input: UnlockPasteInput,
				) {
					const paste = yield* getById(input.id).pipe(
						Effect.catchTag("PasteNotFoundError", () => Effect.succeed(null)),
					);
					return yield* unlockStoredPaste({
						paste,
						input,
						checkRateLimit: () => rateLimit.checkUnlock(input.id),
					});
				});

				return PasteStorageService.of({ create, getById, unlock });
			}),
		);
}

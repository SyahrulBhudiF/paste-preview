import { Context, Effect, Layer } from "effect";
import { PasteStorageError } from "@/infrastructure/errors/paste";

export interface RateLimitBinding {
	limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface PasteRateLimitBindings {
	readonly ip?: RateLimitBinding | undefined;
	readonly unlock?: RateLimitBinding | undefined;
}

export interface PasteRateLimitContract {
	readonly checkIp: (endpoint: string, ip: string) => Effect.Effect<boolean, PasteStorageError>;
	readonly checkUnlock: (pasteId: string) => Effect.Effect<boolean, PasteStorageError>;
}

export class PasteRateLimit extends Context.Service<PasteRateLimit, PasteRateLimitContract>()(
	"paste-preview/infrastructure/services/PasteRateLimit",
) {
	static readonly layer = (bindings: PasteRateLimitBindings): Layer.Layer<PasteRateLimit> => {
		const checkIp = Effect.fn("PasteRateLimit.checkIp")(function* (
			endpoint: string,
			ip: string,
		) {
			const binding = bindings.ip;
			if (!binding) return true;
			return yield* Effect.tryPromise({
				try: () => binding.limit({ key: `${endpoint}:${ip}` }),
				catch: () =>
					new PasteStorageError({
						message: "Could not check IP rate limit.",
						operation: "ip-rate-limit",
					}),
			}).pipe(Effect.map(({ success }) => success));
		});

		const checkUnlock = Effect.fn("PasteRateLimit.checkUnlock")(function* (pasteId: string) {
			const binding = bindings.unlock;
			if (!binding) return true;
			return yield* Effect.tryPromise({
				try: () => binding.limit({ key: `paste:${pasteId}` }),
				catch: () =>
					new PasteStorageError({
						message: "Could not check paste unlock limit.",
						operation: "unlock-rate-limit",
					}),
			}).pipe(Effect.map(({ success }) => success));
		});

		return Layer.succeed(PasteRateLimit, PasteRateLimit.of({ checkIp, checkUnlock }));
	};
}

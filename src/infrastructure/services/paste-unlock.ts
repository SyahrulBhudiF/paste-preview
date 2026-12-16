import { Effect } from "effect";
import { verifyPassword } from "@/infrastructure/crypto/password";
import { PasteStorageError } from "@/infrastructure/errors/paste";
import { toPublicPaste } from "@/infrastructure/paste/views";
import type { PasteUnlockResult, StoredPaste } from "@/infrastructure/schemas/paste";
import type { UnlockPasteInput } from "@/libs/schemas/paste";

interface UnlockStoredPasteInput {
	paste: StoredPaste | null;
	input: UnlockPasteInput;
	checkRateLimit: () => Effect.Effect<boolean, PasteStorageError>;
}

export const unlockStoredPaste: (
	input: UnlockStoredPasteInput,
) => Effect.Effect<PasteUnlockResult, PasteStorageError> = Effect.fn("unlockStoredPaste")(
	function* ({ paste, input, checkRateLimit }) {
		const verifier = paste?.passwordVerifier;
		if (!paste || !verifier) return { status: "invalid" };

		const passwordMatches = yield* Effect.tryPromise({
			try: () => verifyPassword(input.password, verifier),
			catch: () =>
				new PasteStorageError({
					message: "Could not verify paste password.",
					operation: "verify-password",
				}),
		});
		if (passwordMatches) return { status: "unlocked", paste: toPublicPaste(paste) };

		if (!(yield* checkRateLimit())) return { status: "rate-limited" };
		return { status: "invalid" };
	},
);

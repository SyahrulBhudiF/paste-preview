import { env } from "cloudflare:workers";
import { Layer } from "effect";
import { PasteRateLimit, PasteStorageService } from "@/infrastructure/services";
import { makePasteRequestHandler } from "./paste-http";

const PasteRateLimitLive = PasteRateLimit.layer({
	ip: env.RATE_LIMIT,
	unlock: env.PASTE_UNLOCK_RATE_LIMIT,
});

export const PasteServicesLive = PasteStorageService.layer(env.PASTES).pipe(
	Layer.provideMerge(PasteRateLimitLive),
);

export const { handlePasteRequest } = makePasteRequestHandler(PasteServicesLive);

import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { PasteStorageService } from "@/infrastructure/services";
import { makePasteRequestHandler } from "./paste-http";

export const { handlePasteRequest } = makePasteRequestHandler(
	Effect.provide(PasteStorageService, PasteStorageService.layer),
	async (key) => (await env.RATE_LIMIT?.limit({ key }))?.success ?? true,
);

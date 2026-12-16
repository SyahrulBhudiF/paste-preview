import type { Component } from "@effect/ui";
import { HtmlServer } from "@effect/ui/html";
import { Effect, Option, Schema } from "effect";
import { handlePasteRequest, PasteServicesLive } from "@/apis/paste";
import { App } from "@/app";
import { toPasteReadResult } from "@/infrastructure/paste/views";
import { PasteStorageService } from "@/infrastructure/services";
import { GetPasteInputSchema } from "@/libs/schemas/paste";

type Page = Component.Props<typeof App>["page"];

const getPasteId = (pathname: string): string | undefined => {
	const segment = /^\/p\/([^/]+)\/?$/.exec(pathname)?.[1];
	if (!segment) return undefined;
	try {
		const input = Schema.decodeUnknownOption(GetPasteInputSchema)({
			id: decodeURIComponent(segment),
		});
		return Option.getOrUndefined(input)?.id;
	} catch {
		return undefined;
	}
};

const loadPage = Effect.fn("loadPage")(function* (
	pathname: string,
): Effect.fn.Return<Page, never, PasteStorageService> {
	if (pathname === "/") return { _tag: "Editor" } as const;
	const id = getPasteId(pathname);
	if (!id) return { _tag: "NotFound" } as const;

	const storage = yield* PasteStorageService;
	return yield* storage.getById(id).pipe(
		Effect.map((paste) => ({ _tag: "Shared", id, paste: toPasteReadResult(paste) }) as const),
		Effect.catchTags({
			PasteNotFoundError: () => Effect.succeed({ _tag: "NotFound" } as const),
			PasteStorageError: (error) =>
				Effect.logError("Could not load the paste page.", error).pipe(
					Effect.as({ _tag: "Error" } as const),
				),
		}),
	);
});

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
			return handlePasteRequest(request);
		}
		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response("Method not allowed", {
				status: 405,
				headers: { allow: "GET, HEAD" },
			});
		}

		try {
			// Vite transforms the asset in dev and emits it with hashed URLs at build time.
			const template = await env.ASSETS.fetch(new Request(new URL("/index.html", url)));
			if (!template.ok) return new Response(null, { status: 500 });
			const page = await Effect.runPromise(
				loadPage(url.pathname).pipe(Effect.provide(PasteServicesLive)),
			);
			const rendered = await Effect.runPromise(
				HtmlServer.renderToHtml(App, { page }, { includeProps: true }),
			);
			const html = HtmlServer.document(await template.text(), rendered);
			return new Response(request.method === "HEAD" ? null : html, {
				status: page._tag === "NotFound" ? 404 : page._tag === "Error" ? 500 : 200,
				headers: {
					"content-type": "text/html; charset=utf-8",
					"cache-control": "no-store",
				},
			});
		} catch (error) {
			Effect.runSync(Effect.logError("Could not render the paste page.", error));
			return new Response(request.method === "HEAD" ? null : "Could not load this page.", {
				status: 500,
			});
		}
	},
};

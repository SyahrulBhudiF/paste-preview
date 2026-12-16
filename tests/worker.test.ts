import { describe, expect, it, vi } from "vitest";
import worker from "@/worker";

const state = vi.hoisted(() => {
	const entries = new Map<string, string>();
	return {
		entries,
		kv: {
			get: async (key: string) => entries.get(key) ?? null,
			put: async (key: string, value: string) => {
				entries.set(key, value);
			},
			delete: async (key: string) => {
				entries.delete(key);
			},
		},
	};
});

vi.mock("cloudflare:workers", () => ({
	env: {
		PASTES: state.kv,
		RATE_LIMIT: { limit: async () => ({ success: true }) },
		PASTE_UNLOCK_RATE_LIMIT: { limit: async () => ({ success: true }) },
	},
}));

const template =
	'<!doctype html><html><head></head><body><div id="app"><!--app-html--></div></body></html>';
const env = {
	ASSETS: { fetch: async () => new Response(template) },
} as unknown as Env;

const get = (path: string) => new Request(`https://paste.example.test${path}`);
const postJson = (path: string, body: unknown) =>
	new Request(`https://paste.example.test${path}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});

describe("paste preview worker", () => {
	it("serves the editor, shared pages, and not-found responses", async () => {
		const home = await worker.fetch(get("/"), env);
		expect(home.status).toBe(200);
		expect(home.headers.get("content-type")).toContain("text/html");
		expect(home.headers.get("cache-control")).toBe("no-store");
		expect(await home.text()).toContain("Save &amp; share");

		const createdResponse = await worker.fetch(
			postJson("/api/pastes", {
				content: "const answer = 42;",
				language: "typescript",
				title: "Worker test",
			}),
			env,
		);
		expect(createdResponse.status).toBe(200);
		const created = (await createdResponse.json()) as {
			id: string;
			url: string;
			expiresAt: string;
		};
		expect(created.id).toMatch(/^[\w-]{10}$/);
		expect(created.url).toBe(`https://paste.example.test/p/${created.id}`);

		const shared = await worker.fetch(get(`/p/${created.id}`), env);
		expect(shared.status).toBe(200);
		const sharedHtml = await shared.text();
		expect(sharedHtml).toContain("Worker test");
		expect(sharedHtml).toContain("const answer = 42;");

		const missing = await worker.fetch(get("/p/missing-id-123"), env);
		expect(missing.status).toBe(404);
		expect(await missing.text()).toContain("Page not found");

		const method = await worker.fetch(postJson("/", {}), env);
		expect(method.status).toBe(405);
		expect(method.headers.get("allow")).toBe("GET, HEAD");
	});

	it("keeps locked pages free of content and unlocks through the API", async () => {
		const password = "cobalt-forest-ember";
		const createdResponse = await worker.fetch(
			postJson("/api/pastes", {
				content: "secret body",
				language: "text",
				password,
			}),
			env,
		);
		const created = (await createdResponse.json()) as { id: string };

		const lockedApi = await worker.fetch(get(`/api/pastes/${created.id}`), env);
		expect(await lockedApi.json()).toEqual({
			status: "locked",
			expiresAt: expect.any(String),
		});

		const lockedPage = await worker.fetch(get(`/p/${created.id}`), env);
		expect(lockedPage.status).toBe(200);
		const lockedHtml = await lockedPage.text();
		expect(lockedHtml).toContain("This paste is password-protected");
		expect(lockedHtml).not.toContain("secret body");
		expect(lockedHtml).not.toContain(password);
		expect(lockedHtml).not.toContain("passwordVerifier");

		const wrong = await worker.fetch(
			postJson(`/api/pastes/${created.id}/unlock`, { password: "wrong-password" }),
			env,
		);
		expect(await wrong.json()).toEqual({ status: "invalid" });

		const unlocked = await worker.fetch(
			postJson(`/api/pastes/${created.id}/unlock`, { password }),
			env,
		);
		const unlockedBody = (await unlocked.json()) as {
			status: string;
			paste: { content: string };
		};
		expect(unlockedBody).toMatchObject({
			status: "unlocked",
			paste: { content: "secret body" },
		});
		expect(unlockedBody.paste).not.toHaveProperty("passwordVerifier");
	});
});

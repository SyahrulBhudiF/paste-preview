import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "paste-preview",
		compatibilityDate: "2026-07-01",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "./src/worker.ts",
		assets: {
			htmlHandling: "none",
			runWorkerFirst: ["/", "/index.html", "/p/*", "/api/*"],
		},
		env: {
			ASSETS: bindings.assets(),
			PASTES: bindings.kv(),
			RATE_LIMIT: bindings.rateLimit({
				namespace: "1001",
				simple: { limit: 10, period: 60 },
			}),
			PASTE_UNLOCK_RATE_LIMIT: bindings.rateLimit({
				namespace: "1002",
				simple: { limit: 100, period: 60 },
			}),
		},
		observability: { enabled: true },
	},
});

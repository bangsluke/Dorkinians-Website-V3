const DEFAULT_SEEDER_URL = "https://dorkinians-database-v3-0e9a731483c7.herokuapp.com";
const DEFAULT_ORIGIN = "https://dorkinians-website-v3.netlify.app";

/** Server-side call to the seeder with the shared key and the Origin its CORS check expects. */
export async function fetchSeeder(path: string, init: { method: "GET" | "POST"; body?: string; timeoutMs?: number }): Promise<Response> {
	const apiKey = process.env.SEED_API_KEY;
	if (!apiKey) {
		throw new Error("SEED_API_KEY not configured");
	}
	const baseUrl = (process.env.HEROKU_SEEDER_URL || DEFAULT_SEEDER_URL).replace(/\/+$/, "");
	const origin = (process.env.ALLOWED_ORIGIN || DEFAULT_ORIGIN).split(",")[0].trim();
	return fetch(`${baseUrl}/${path.replace(/^\/+/, "")}`, {
		method: init.method,
		headers: { "Content-Type": "application/json", "X-API-Key": apiKey, Origin: origin },
		body: init.body,
		cache: "no-store",
		signal: AbortSignal.timeout(init.timeoutMs ?? 10_000),
	});
}

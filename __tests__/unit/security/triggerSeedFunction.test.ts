/** The scheduled seed function must refuse everyone except the cron job. Network and email are faked throughout. */
const SECRET = "s".repeat(40);

type Result = { statusCode: number; body?: string };

describe("netlify trigger-seed function", () => {
	const realEnv = process.env;
	const realFetch = global.fetch;
	let fetchMock: jest.Mock;

	const call = async (headers: Record<string, string>, body = "{}"): Promise<Result> => {
		jest.resetModules();
		const { handler } = require("@/netlify/functions/trigger-seed.js");
		return handler({ httpMethod: "POST", headers, queryStringParameters: {}, body }, {});
	};

	beforeEach(() => {
		process.env = { ...realEnv, SEED_CRON_SECRET: SECRET, SEED_API_KEY: "k".repeat(32), HEROKU_SEEDER_URL: "https://seeder.example.com" };
		for (const key of Object.keys(process.env)) if (key.startsWith("SMTP_")) delete process.env[key];
		fetchMock = jest.fn().mockImplementation(async () => new Response('{"success":true,"status":"started"}', { status: 200 }));
		global.fetch = fetchMock as unknown as typeof fetch;
		jest.spyOn(console, "log").mockImplementation(() => {});
		jest.spyOn(console, "warn").mockImplementation(() => {});
		jest.spyOn(console, "error").mockImplementation(() => {});
	});
	afterEach(() => {
		process.env = realEnv;
		global.fetch = realFetch;
		jest.restoreAllMocks();
	});

	it.each([
		["no secret", {}],
		["the wrong secret", { "x-cron-secret": "w".repeat(40) }],
		["a secret of another length", { "x-cron-secret": "short" }],
	])("refuses a call with %s", async (_label, headers) => {
		expect((await call(headers as Record<string, string>)).statusCode).toBeGreaterThanOrEqual(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("refuses every call when the secret is not set up", async () => {
		delete process.env.SEED_CRON_SECRET;
		expect((await call({ "x-cron-secret": "" })).statusCode).toBeGreaterThanOrEqual(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("starts the seed for the right secret", async () => {
		expect((await call({ "x-cron-secret": SECRET })).statusCode).toBe(200);
		expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith("https://seeder.example.com") && String(url).endsWith("/seed"))).toBe(true);
	});
});

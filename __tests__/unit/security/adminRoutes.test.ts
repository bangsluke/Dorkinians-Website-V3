import { NextRequest } from "next/server";
import { appConfig } from "@/config-and-release/config";
import { isAllowedSeederPath } from "@/lib/admin/seederEndpoints";

const mockAuth = jest.fn();
const mockClearAll = jest.fn();
const mockGetQuestions = jest.fn();
jest.mock("@/lib/auth/auth", () => ({ auth: () => mockAuth() }));
jest.mock("@/lib/services/unansweredQuestionLogger", () => ({
	unansweredQuestionLogger: {
		getUnansweredQuestions: () => mockGetQuestions(),
		clearAllQuestions: () => mockClearAll(),
		clearQuestion: jest.fn(),
	},
}));

import { DELETE as clearQuestions, GET as listQuestions } from "@/app/api/admin/unanswered-questions/route";
import { GET as seederGet, POST as seederPost } from "@/app/api/admin/seeder/[...path]/route";
import { POST as triggerSeed } from "@/app/api/trigger-seed/route";

const csrf = { "X-CSRF-Token": "token", cookie: "csrf-token=token" };
const post = (url: string, headers: Record<string, string> = csrf) => new NextRequest(url, { method: "POST", headers, body: "{}" });
const context = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) });
const callers: [string, unknown][] = [
	["signed out", null],
	["signed in as someone else", { user: { email: "someone@example.com" } }],
];

describe("admin routes", () => {
	let fetchMock: jest.Mock;
	const realFetch = global.fetch;

	beforeEach(() => {
		fetchMock = jest.fn().mockImplementation(async () => new Response("{\"success\":true}", { status: 200 }));
		global.fetch = fetchMock as unknown as typeof fetch;
		process.env.SEED_API_KEY = "k".repeat(32);
		mockGetQuestions.mockResolvedValue([]);
	});
	afterEach(() => {
		global.fetch = realFetch;
	});

	it.each(callers)("refuse a caller who is %s", async (_label, session) => {
		mockAuth.mockResolvedValue(session);
		const responses = await Promise.all([
			listQuestions(new NextRequest("http://localhost/api/admin/unanswered-questions")),
			clearQuestions(new NextRequest("http://localhost/api/admin/unanswered-questions", { method: "DELETE" })),
			seederGet(new NextRequest("http://localhost/api/admin/seeder/jobs"), context("jobs")),
			seederPost(post("http://localhost/api/admin/seeder/jobs/clear-all"), context("jobs/clear-all")),
			triggerSeed(post("http://localhost/api/trigger-seed")),
		]);
		expect(responses.map((response) => response.status)).toEqual([401, 401, 401, 401, 401]);
		expect(mockClearAll).not.toHaveBeenCalled();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	describe("for the admin", () => {
		beforeEach(() => mockAuth.mockResolvedValue({ user: { email: appConfig.contact.toUpperCase() } }));

		it("start a seed with the server-side key and never return it", async () => {
			const response = await triggerSeed(post("http://localhost/api/trigger-seed"));
			expect(response.status).toBe(200);
			const [url, init] = fetchMock.mock.calls[0];
			expect(url).toMatch(/\/seed$/);
			expect(init.headers["X-API-Key"]).toBe("k".repeat(32));
			expect(JSON.parse(init.body).triggerSource).toBe("admin");
			expect(await response.text()).not.toContain("k".repeat(32));
		});

		it("report a failed start instead of claiming the run began", async () => {
			fetchMock.mockRejectedValue(new TypeError("fetch failed"));
			expect((await triggerSeed(post("http://localhost/api/trigger-seed"))).status).toBe(502);
		});

		it("need a CSRF token to change anything", async () => {
			const response = await seederPost(post("http://localhost/api/admin/seeder/jobs/clear-all", {}), context("jobs/clear-all"));
			expect(response.status).toBe(403);
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it("only reach the listed seeder endpoints", async () => {
			expect((await seederGet(new NextRequest("http://localhost/x"), context("jobs"))).status).toBe(200);
			expect((await seederPost(post("http://localhost/x"), context("test-csv"))).status).toBe(404);
			expect(fetchMock).toHaveBeenCalledTimes(1);
		});
	});

	it.each(["../seed", "status/../seed", "status/a/b", "status/a?x=1", "seed", ""])("the seeder allowlist refuses %p", (path) => {
		expect(isAllowedSeederPath("GET", path)).toBe(false);
		expect(isAllowedSeederPath("POST", path)).toBe(false);
	});
});

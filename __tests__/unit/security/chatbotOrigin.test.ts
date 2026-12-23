import { NextRequest } from "next/server";

jest.mock("@/lib/services/chatbotService", () => ({ ChatbotService: { getInstance: jest.fn() } }));

import { POST } from "@/app/api/chatbot/route";

const HOST = "develop--example.netlify.app";
// An empty question is refused with 400, but only after the origin check has let the request through
const status = async (origin: string) =>
	(await POST(new NextRequest(`https://${HOST}/api/chatbot`, { method: "POST", headers: { host: HOST, origin }, body: '{"question":""}' }))).status;

describe("chatbot origin check in production", () => {
	beforeEach(() => jest.replaceProperty(process, "env", { ...process.env, NODE_ENV: "production", ALLOWED_ORIGIN: "https://live.example.com" }));
	afterEach(() => jest.restoreAllMocks());

	it.each([`https://${HOST}`, "https://live.example.com"])("allows %s", async (origin) => {
		expect(await status(origin)).toBe(400);
	});

	it.each(["https://evil.example.com", `https://${HOST}.evil.example.com`, `http://${HOST}`])("refuses %s", async (origin) => {
		expect(await status(origin)).toBe(403);
	});
});

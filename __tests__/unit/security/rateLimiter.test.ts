import { NextRequest } from "next/server";
import { createRateLimiter } from "@/lib/middleware/rateLimiter";

const request = (headers: Record<string, string>) => new NextRequest("http://localhost/api/x", { headers });

describe("rate limiter", () => {
	it("counts each named limiter separately for the same visitor", async () => {
		const chatbot = createRateLimiter({ name: "t-chatbot", windowMs: 60_000, maxRequests: 1 });
		const data = createRateLimiter({ name: "t-data", windowMs: 60_000, maxRequests: 5 });
		const visitor = { "x-forwarded-for": "10.0.0.1" };
		for (let i = 0; i < 3; i++) expect(await data(request(visitor))).toBeNull();
		expect(await chatbot(request(visitor))).toBeNull();
		expect((await chatbot(request(visitor)))?.status).toBe(429);
	});

	it("cannot be dodged by changing x-forwarded-for behind Netlify", async () => {
		const limiter = createRateLimiter({ name: "t-spoof", windowMs: 60_000, maxRequests: 1 });
		const from = (spoofed: string) => request({ "x-nf-client-connection-ip": "10.0.0.2", "x-forwarded-for": spoofed });
		expect(await limiter(from("1.1.1.1"))).toBeNull();
		expect((await limiter(from("2.2.2.2")))?.status).toBe(429);
	});
});

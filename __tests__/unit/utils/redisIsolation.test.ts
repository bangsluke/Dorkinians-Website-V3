import { getRedisClient, resetRedisClientForTests } from "@/lib/utils/redisClient";

describe("test isolation from the shared cache", () => {
	it("jest.setup blanks the Upstash credentials that .env provides", () => {
		expect(process.env.UPSTASH_REDIS_REST_URL).toBeFalsy();
		expect(process.env.UPSTASH_REDIS_REST_TOKEN).toBeFalsy();
	});

	it("never creates a client under test, even with credentials set", () => {
		process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
		process.env.UPSTASH_REDIS_REST_TOKEN = "token";
		resetRedisClientForTests();
		expect(getRedisClient()).toBeNull();
		delete process.env.UPSTASH_REDIS_REST_URL;
		delete process.env.UPSTASH_REDIS_REST_TOKEN;
	});
});

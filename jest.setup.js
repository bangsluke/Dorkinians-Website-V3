// Jest setup file
require("@testing-library/jest-dom");

// Never let tests reach the shared Upstash Redis: mock data written there is served by the live site.
// dotenv keeps values that are already set, so these must be blanked before it loads.
process.env.UPSTASH_REDIS_REST_URL = "";
process.env.UPSTASH_REDIS_REST_TOKEN = "";

// Load environment variables from .env file
require("dotenv").config({ path: ".env" });
// Feature flags: `config-and-release/config.ts` enables all flags when NODE_ENV === "test" (set below).

// Production database environment variables for real testing
process.env.NODE_ENV = "test";
// All environments now use Neo4j Aura (PROD_NEO4J_* variables)

// Global test timeout - increased for database operations
jest.setTimeout(60000);

// Conditional logging based on JEST_VERBOSE environment variable
const isVerbose = process.env.JEST_VERBOSE === "true";

if (isVerbose) {
	// Enable real console output for debugging database operations
	console.log("🧪 Jest setup: Testing against production database");
	console.log("🔗 Neo4j URI:", process.env.PROD_NEO4J_URI);
	console.log("👤 Neo4j User:", process.env.PROD_NEO4J_USER);
	console.log("⏱️  Test timeout:", 60000, "ms");
	console.log("📝 Verbose mode: ENABLED - Detailed logging active");
} else {
	// Clean, minimal output for regular test runs
	console.log("🧪 Jest setup: Production database testing configured");
}

afterAll(async () => {
	// Ensure singleton DB drivers do not keep Jest alive.
	try {
		const { neo4jService } = require("./lib/neo4j");
		if (neo4jService && typeof neo4jService.disconnect === "function") {
			await neo4jService.disconnect();
		}
	} catch {
		// Ignore when tests mock/replace neo4j module.
	}
	try {
		const { neo4jService } = require("./netlify/functions/lib/neo4j.js");
		if (neo4jService && typeof neo4jService.disconnect === "function") {
			await neo4jService.disconnect();
		}
	} catch {
		// Ignore when tests mock/replace the Netlify neo4j module.
	}
});

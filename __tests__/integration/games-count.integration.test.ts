jest.mock("../../lib/neo4j", () => ({
	neo4jService: { connect: jest.fn(), runQuery: jest.fn(), getGraphLabel: jest.fn(() => "test-graph") },
}));

const db = () => (jest.requireMock("../../lib/neo4j") as { neo4jService: { connect: jest.Mock; runQuery: jest.Mock } }).neo4jService;

async function ask(body: unknown) {
	const { POST } = await import("../../app/api/games-count/route");
	return POST(new Request("http://localhost/api/games-count", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }) as never);
}

describe("games-count API (POST)", () => {
	beforeEach(() => {
		jest.clearAllMocks();
		db().connect.mockResolvedValue(true);
		db().runQuery.mockResolvedValue({ records: [{ get: () => 61 }] });
	});

	it("returns how many games the filters leave", async () => {
		const res = await ask({ scope: "player", playerName: "Luke Bangs", filters: { location: ["Home"] } });
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ games: 61 });
	});

	it.each([["{"], [{}], [{ scope: "player" }], [{ scope: "team", teamName: "" }], [{ scope: "club", filters: { location: ["Moon"] } }]])("refuses a bad request: %j", async (body) => {
		const res = await ask(body);
		expect(res.status).toBe(400);
		expect(db().runQuery).not.toHaveBeenCalled();
	});

	it("says so when the database cannot be reached", async () => {
		db().connect.mockResolvedValue(false);
		expect((await ask({ scope: "club" })).status).toBe(500);
	});
});

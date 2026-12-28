import { bestOpposition, conversion, finishOn, mainMinuteStat } from "@/lib/motion/statFocus";

const row = (name: string, appearances: number, goals: number, assists: number) => ({ name, appearances, goals, assists, goalsPerApp: goals / appearances, assistsPerApp: assists / appearances });

describe("bestOpposition", () => {
	it("ignores a one-off when someone has been faced three times", () => {
		expect(bestOpposition([row("One-off", 1, 4, 0), row("Regular", 4, 5, 1), row("Other", 3, 1, 1)])?.name).toBe("Regular");
	});
	it("falls back to fewer games when nobody has been faced three times", () => {
		expect(bestOpposition([row("A", 1, 1, 0), row("B", 1, 2, 0)])?.name).toBe("B");
		expect(bestOpposition([row("A", 1, 3, 0), row("B", 2, 2, 0)])?.name).toBe("B");
	});
	it("settles ties on more goals and assists", () => {
		expect(bestOpposition([row("Six games", 6, 6, 0), row("Three games", 3, 3, 0)])?.name).toBe("Six games");
		expect(bestOpposition([row("Three games", 3, 3, 0), row("Six games", 6, 6, 0)])?.name).toBe("Six games");
	});
	it("has no answer without a goal or an assist", () => {
		expect(bestOpposition([])).toBeNull();
		expect(bestOpposition([row("A", 5, 0, 0)])).toBeNull();
	});
});

describe("minutes per stat", () => {
	const stats = [
		{ short: "goal", minutes: 200 },
		{ short: "assist", minutes: 0 },
		{ short: "clean sheet", minutes: 300 },
	];
	it("picks goals conceded for goalkeepers and defenders, goals for the rest", () => {
		expect(mainMinuteStat({ gk: 10, def: 5, mid: 8, fwd: 2 })).toBe("conceded");
		expect(mainMinuteStat({ gk: 0, def: 5, mid: 8, fwd: 2 })).toBe("goal");
		expect(mainMinuteStat({ gk: 0, def: 0, mid: 0, fwd: 0 })).toBe("goal");
	});
	it("goes through every stat with a time, then the chosen one again", () => {
		expect(finishOn(stats, "goal").map((s) => s.short)).toEqual(["goal", "clean sheet", "goal"]);
		expect(finishOn(stats, "clean sheet").map((s) => s.short)).toEqual(["goal", "clean sheet", "clean sheet"]);
		expect(finishOn(stats, "conceded").map((s) => s.short)).toEqual(["goal", "clean sheet", "clean sheet"]);
		expect(finishOn(stats, "assist").map((s) => s.short)).toEqual(["goal", "clean sheet", "goal"]);
	});
});

describe("conversion", () => {
	it("is null when no penalties were taken", () => {
		expect(conversion(0, 0)).toBeNull();
		expect(conversion(11, 3)).toBe(79);
	});
});

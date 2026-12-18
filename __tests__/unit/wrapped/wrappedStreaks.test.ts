import { pickLongestAppearanceWindowStreak, type WrappedStreakAppearance } from "@/lib/wrapped/wrappedStreaks";

function app(overrides: Partial<WrappedStreakAppearance> = {}): WrappedStreakAppearance {
	return { goals: 0, assists: 0, cleanSheets: 0, yellowCards: 1, redCards: 0, result: "L", ...overrides };
}

describe("pickLongestAppearanceWindowStreak", () => {
	test("returns null when no streak reaches 3", () => {
		expect(pickLongestAppearanceWindowStreak([app({ goals: 1 }), app({ goals: 1 }), app()])).toBeNull();
	});

	test("finds the longest consecutive run across streak types", () => {
		const rows = [
			app({ goals: 1, result: "W" }),
			app({ goals: 1, result: "W" }),
			app({ goals: 1, result: "W" }),
			app({ result: "W" }),
			app({ goals: 1, result: "L" }),
		];
		expect(pickLongestAppearanceWindowStreak(rows)).toEqual({ type: "Win", value: 4 });
	});

	test("a break resets the run", () => {
		const rows = [
			app({ assists: 1 }),
			app({ assists: 1 }),
			app(),
			app({ assists: 1 }),
			app({ assists: 1 }),
			app({ assists: 1 }),
		];
		expect(pickLongestAppearanceWindowStreak(rows)).toEqual({ type: "Assist", value: 3 });
	});

	test("discipline streak counts games without cards", () => {
		const rows = [app({ yellowCards: 0 }), app({ yellowCards: 0 }), app({ yellowCards: 0 })];
		expect(pickLongestAppearanceWindowStreak(rows)).toEqual({ type: "Discipline (no cards)", value: 3 });
	});
});

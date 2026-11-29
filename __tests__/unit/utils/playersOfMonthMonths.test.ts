import {
	buildOrderedPomMonths,
	compareFootballSeasonMonths,
	monthNameFromAwardDate,
	monthNameFromSeasonMonth,
} from "@/lib/utils/playersOfMonthMonths";

describe("monthNameFromSeasonMonth", () => {
	it("parses 2026/27-October style values", () => {
		expect(monthNameFromSeasonMonth("2026/27-October")).toBe("October");
		expect(monthNameFromSeasonMonth("2026/27-November")).toBe("November");
		expect(monthNameFromSeasonMonth("2025/26-April")).toBe("April");
	});

	it("normalizes casing of the month segment", () => {
		expect(monthNameFromSeasonMonth("2026/27-october")).toBe("October");
		expect(monthNameFromSeasonMonth("2026/27-SEPTEMBER")).toBe("September");
	});

	it("returns null for missing or invalid values", () => {
		expect(monthNameFromSeasonMonth(null)).toBeNull();
		expect(monthNameFromSeasonMonth("")).toBeNull();
		expect(monthNameFromSeasonMonth("2026/27")).toBeNull();
		expect(monthNameFromSeasonMonth("2026/27-NotAMonth")).toBeNull();
	});
});

describe("monthNameFromAwardDate", () => {
	it("parses ISO and YYYY-MM-DD dates", () => {
		expect(monthNameFromAwardDate("2026-08-11")).toBe("August");
		expect(monthNameFromAwardDate("2026-09-05T00:00:00.000Z")).toBe("September");
	});

	it("parses award sheet style dates", () => {
		expect(monthNameFromAwardDate("Tue, 11 Aug 2026")).toBe("August");
		expect(monthNameFromAwardDate("Sat, 5 Sep 2026")).toBe("September");
	});

	it("returns null for invalid dates", () => {
		expect(monthNameFromAwardDate(null)).toBeNull();
		expect(monthNameFromAwardDate("not-a-date")).toBeNull();
	});
});

describe("buildOrderedPomMonths", () => {
	it("unions match months and award dates in August-to-July order for 2026/27", () => {
		const months = buildOrderedPomMonths({
			seasonMonths: [
				"2026/27-November",
				"2026/27-August",
				"2026/27-July",
				"2026/27-October",
				"2026/27-September",
			],
			awardDates: ["Tue, 11 Aug 2026", "Sat, 5 Sep 2026"],
		});

		expect(months).toEqual([
			"August",
			"September",
			"October",
			"November",
			"July",
		]);
	});

	it("includes award-only months that have no MatchDetail rows", () => {
		const months = buildOrderedPomMonths({
			seasonMonths: ["2024/25-August", "2024/25-September"],
			awardDates: ["Sat, 4 Jan 2025"],
		});

		expect(months).toEqual(["August", "September", "January"]);
	});

	it("deduplicates months from both sources", () => {
		const months = buildOrderedPomMonths({
			seasonMonths: ["2026/27-August", "2026/27-August"],
			awardDates: ["2026-08-11", "Tue, 11 Aug 2026"],
		});

		expect(months).toEqual(["August"]);
	});

	it("returns an empty list when neither source has months", () => {
		expect(buildOrderedPomMonths({})).toEqual([]);
		expect(buildOrderedPomMonths({ seasonMonths: [], awardDates: [] })).toEqual([]);
	});
});

describe("compareFootballSeasonMonths", () => {
	it("orders August before September and July last", () => {
		expect(compareFootballSeasonMonths("August", "September")).toBeLessThan(0);
		expect(compareFootballSeasonMonths("July", "August")).toBeGreaterThan(0);
		expect(compareFootballSeasonMonths("November", "October")).toBeGreaterThan(0);
	});
});

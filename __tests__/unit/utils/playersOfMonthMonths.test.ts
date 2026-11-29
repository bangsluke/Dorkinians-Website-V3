import {
	buildOrderedPomMonths,
	comparePomMonthsBySeason,
	inferCalendarYearForSeasonMonth,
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

describe("inferCalendarYearForSeasonMonth", () => {
	it("puts July and August in the season start year", () => {
		expect(inferCalendarYearForSeasonMonth("2026/27", "July")).toBe(2026);
		expect(inferCalendarYearForSeasonMonth("2026/27", "August")).toBe(2026);
		expect(inferCalendarYearForSeasonMonth("2026/27", "December")).toBe(2026);
	});

	it("puts January–June in the season end year", () => {
		expect(inferCalendarYearForSeasonMonth("2026/27", "January")).toBe(2027);
		expect(inferCalendarYearForSeasonMonth("2026/27", "April")).toBe(2027);
		expect(inferCalendarYearForSeasonMonth("2026/27", "June")).toBe(2027);
	});
});

describe("monthNameFromAwardDate", () => {
	it("parses ISO and YYYY-MM-DD dates", () => {
		expect(monthNameFromAwardDate("2026-08-11")).toBe("August");
		expect(monthNameFromAwardDate("2026-09-05T12:00:00.000Z")).toBe("September");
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
	it("orders July 2026 before August 2026 using real dates", () => {
		const months = buildOrderedPomMonths({
			season: "2026/27",
			seasonMonths: [
				"2026/27-November",
				"2026/27-August",
				"2026/27-July",
				"2026/27-October",
				"2026/27-September",
			],
			seasonMonthEarliestDates: [
				"Sun, 1 Nov 2026",
				"Tue, 11 Aug 2026",
				"Thu, 23 Jul 2026",
				"Sat, 3 Oct 2026",
				"Sat, 5 Sep 2026",
			],
			awardDates: ["Tue, 11 Aug 2026", "Sat, 5 Sep 2026"],
		});

		expect(months).toEqual([
			"July",
			"August",
			"September",
			"October",
			"November",
		]);
	});

	it("orders July before August using season year inference when dates are missing", () => {
		const months = buildOrderedPomMonths({
			season: "2026/27",
			seasonMonths: [
				"2026/27-November",
				"2026/27-August",
				"2026/27-July",
				"2026/27-October",
				"2026/27-September",
			],
		});

		expect(months).toEqual([
			"July",
			"August",
			"September",
			"October",
			"November",
		]);
	});

	it("places January after December within a season", () => {
		const months = buildOrderedPomMonths({
			season: "2025/26",
			seasonMonths: ["2025/26-December", "2025/26-January", "2025/26-August"],
		});

		expect(months).toEqual(["August", "December", "January"]);
	});

	it("includes award-only months that have no MatchDetail rows", () => {
		const months = buildOrderedPomMonths({
			season: "2024/25",
			seasonMonths: ["2024/25-August", "2024/25-September"],
			awardDates: ["Sat, 4 Jan 2025"],
		});

		expect(months).toEqual(["August", "September", "January"]);
	});

	it("deduplicates months from both sources", () => {
		const months = buildOrderedPomMonths({
			season: "2026/27",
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

describe("comparePomMonthsBySeason", () => {
	it("orders July 2026 before August 2026", () => {
		expect(comparePomMonthsBySeason("July", "August", "2026/27")).toBeLessThan(0);
		expect(comparePomMonthsBySeason("November", "October", "2026/27")).toBeGreaterThan(0);
		expect(comparePomMonthsBySeason("December", "January", "2026/27")).toBeLessThan(0);
	});
});

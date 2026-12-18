import {
	calendarYearBounds,
	parseWrappedIncludeFriendlies,
	parseWrappedYear,
	pickDefaultCalendarYear,
	resolveWrappedPeriod,
	sortYearsDesc,
	wrappedFixturePeriodWhere,
	wrappedFriendliesQuery,
} from "@/lib/wrapped/periodFilter";

describe("periodFilter", () => {
	test("parseWrappedYear accepts only sane four-digit years", () => {
		expect(parseWrappedYear("2026")).toBe(2026);
		expect(parseWrappedYear(" 2025 ")).toBe(2025);
		expect(parseWrappedYear("2025/26")).toBeNull();
		expect(parseWrappedYear("26")).toBeNull();
		expect(parseWrappedYear("1800")).toBeNull();
		expect(parseWrappedYear(undefined)).toBeNull();
	});

	test("resolveWrappedPeriod is calendar only for a valid year", () => {
		expect(resolveWrappedPeriod({ year: "2026" })).toBe("calendar");
		expect(resolveWrappedPeriod({ year: "bad" })).toBe("season");
		expect(resolveWrappedPeriod({})).toBe("season");
		expect(resolveWrappedPeriod({ period: "calendar" })).toBe("calendar");
	});

	test("calendarYearBounds spans 1 Jan to 31 Dec", () => {
		expect(calendarYearBounds(2026)).toEqual({ dateFrom: "2026-01-01", dateTo: "2026-12-31" });
	});

	test("sortYearsDesc orders newest first", () => {
		expect(sortYearsDesc(["2024", "2026", "2025"])).toEqual(["2026", "2025", "2024"]);
	});

	test("pickDefaultCalendarYear prefers current year when the player has apps in it", () => {
		const now = new Date(2026, 11, 18);
		expect(pickDefaultCalendarYear(["2026", "2025"], now)).toBe("2026");
		expect(pickDefaultCalendarYear(["2025", "2024"], now)).toBe("2025");
		expect(pickDefaultCalendarYear([], now)).toBeNull();
	});

	test("wrappedFixturePeriodWhere uses season params or date window", () => {
		expect(wrappedFixturePeriodWhere("f", "season", true)).toBe("((f.season = $seasonNorm OR f.season = $seasonHyphen))");
		const cal = wrappedFixturePeriodWhere("f2", "calendar", true);
		expect(cal).toContain("substring(toString(f2.date), 0, 10) >= $dateFrom");
		expect(cal).toContain("<= $dateTo");
		expect(cal).not.toContain("season");
		expect(cal).not.toContain("friendly");
	});

	test("wrappedFixturePeriodWhere leaves friendlies out by default", () => {
		const friendlyClause = "toLower(trim(coalesce(f.compType, ''))) <> 'friendly'";
		expect(wrappedFixturePeriodWhere("f", "season")).toBe(
			`((f.season = $seasonNorm OR f.season = $seasonHyphen) AND ${friendlyClause})`,
		);
		expect(wrappedFixturePeriodWhere("f", "calendar")).toContain(`AND ${friendlyClause})`);
		expect(wrappedFixturePeriodWhere("f", "calendar", true)).not.toContain("compType");
	});

	test("friendlies opt-in is parsed from the query and only written when on", () => {
		expect(parseWrappedIncludeFriendlies("1")).toBe(true);
		expect(parseWrappedIncludeFriendlies("true")).toBe(true);
		expect(parseWrappedIncludeFriendlies("0")).toBe(false);
		expect(parseWrappedIncludeFriendlies(null)).toBe(false);
		expect(wrappedFriendliesQuery(true)).toBe("friendlies=1");
		expect(wrappedFriendliesQuery(false)).toBe("");
	});
});

import {
	getActiveWrappedPromo,
	isCalendarWrappedPromoMonth,
	isSeasonWrappedPromoMonth,
} from "@/lib/wrapped/seasonWrappedPromo";

describe("isSeasonWrappedPromoMonth", () => {
	test("April through August are promo months", () => {
		expect(isSeasonWrappedPromoMonth(new Date("2026-04-01T12:00:00Z"))).toBe(true);
		expect(isSeasonWrappedPromoMonth(new Date("2026-06-15T12:00:00Z"))).toBe(true);
		expect(isSeasonWrappedPromoMonth(new Date("2026-08-31T12:00:00Z"))).toBe(true);
	});

	test("March and September are outside promo window", () => {
		expect(isSeasonWrappedPromoMonth(new Date("2026-03-31T12:00:00Z"))).toBe(false);
		expect(isSeasonWrappedPromoMonth(new Date("2026-09-01T12:00:00Z"))).toBe(false);
	});
});

describe("isCalendarWrappedPromoMonth", () => {
	test("December is the only calendar promo month", () => {
		expect(isCalendarWrappedPromoMonth(new Date(2026, 11, 1, 12))).toBe(true);
		expect(isCalendarWrappedPromoMonth(new Date(2026, 11, 31, 12))).toBe(true);
		expect(isCalendarWrappedPromoMonth(new Date(2026, 10, 30, 12))).toBe(false);
		expect(isCalendarWrappedPromoMonth(new Date(2027, 0, 1, 12))).toBe(false);
	});

	test("never overlaps the season promo window", () => {
		for (let m = 0; m < 12; m++) {
			const d = new Date(2026, m, 15, 12);
			expect(isCalendarWrappedPromoMonth(d) && isSeasonWrappedPromoMonth(d)).toBe(false);
		}
	});
});

describe("getActiveWrappedPromo", () => {
	test("December promotes the current calendar year", () => {
		expect(getActiveWrappedPromo(new Date(2026, 11, 18))).toEqual({ period: "calendar", label: "2026", query: "year=2026" });
	});

	test("April to August promotes the season that just finished", () => {
		expect(getActiveWrappedPromo(new Date(2026, 3, 1))).toEqual({
			period: "season",
			label: "2025/26",
			query: "season=2025%2F26",
		});
		expect(getActiveWrappedPromo(new Date(2026, 7, 31))?.label).toBe("2025/26");
	});

	test("other months have no promo", () => {
		for (const m of [0, 1, 2, 8, 9, 10]) {
			expect(getActiveWrappedPromo(new Date(2026, m, 15))).toBeNull();
		}
	});
});

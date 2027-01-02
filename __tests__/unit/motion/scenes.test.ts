/** @jest-environment jsdom */
import { bestUnbeaten, outcomeOf } from "@/components/motion/scenes/league";
import { gapFor, ordinal } from "@/components/motion/scenes/shared";
import { leanOf } from "@/lib/motion/depth";

const games = (results: string, compType = "League") => results.split("").map((result) => ({ result, compType }));

describe("results", () => {
	test("reads the outcome however it is written", () => {
		expect([outcomeOf("W"), outcomeOf("d 1-1"), outcomeOf("Loss"), outcomeOf(""), outcomeOf(null)]).toEqual(["W", "D", "L", null, null]);
	});
	test("finds the longest unbeaten run", () => {
		expect(bestUnbeaten(games("WLWDWWLW"))).toBe(4);
		expect(bestUnbeaten(games("LL"))).toBe(0);
	});
});

describe("cards tipping up on scroll", () => {
	test("upright in the upper part of the screen, right back at the bottom", () => {
		expect(leanOf(100, 600, 5000)).toBe(0);
		expect(leanOf(600 * 0.86, 600, 5000)).toBeCloseTo(0.5);
		expect(leanOf(900, 600, 5000)).toBe(1);
	});
	test("everything stands up at the end of the page", () => {
		expect(leanOf(590, 600, 0)).toBe(0);
		expect(leanOf(590, 600, -3)).toBe(0);
	});
});

test("long lists speed up so they still finish in time", () => {
	expect(gapFor(4)).toBe(180);
	expect(gapFor(100) * 100).toBeLessThanOrEqual(1700);
	expect([1, 2, 3, 11, 12, 21, 103].map(ordinal)).toEqual(["1st", "2nd", "3rd", "11th", "12th", "21st", "103rd"]);
});

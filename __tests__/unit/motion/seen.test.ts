/** @jest-environment jsdom */
import { badgeTierIndex, changedRecords, claimEntrance, localDayKey, newBadges, readSeen, statGains, writeSeen } from "@/lib/motion/seen";
import { planRoll } from "@/lib/motion/roll";
import { initialsOf, slicePath } from "@/lib/motion/shapes";

describe("what this device has already seen", () => {
	test("a first look sets the baseline and celebrates nothing", () => {
		expect(readSeen("never")).toBeNull();
		expect(statGains(null, { goals: 40 })).toEqual([]);
		expect(newBadges(null, { goals: "gold" })).toEqual([]);
		expect(changedRecords(null, { a: { holder: "A Player", value: "9" } })).toEqual({});
	});

	test("round trips through storage and survives damaged values", () => {
		writeSeen("stats:x", { goals: 3 });
		expect(readSeen("stats:x")).toEqual({ goals: 3 });
		window.localStorage.setItem("dorkinians-seen:bad", "{oops");
		expect(readSeen("bad")).toBeNull();
	});

	test("only increases count as gains", () => {
		expect(statGains({ goals: 3, assists: 5, mom: 1 }, { goals: 5, assists: 4, mom: 1, starts: 9 })).toEqual([{ key: "goals", from: 3, to: 5, gain: 2 }]);
	});

	test("a badge counts when it is new or has gone up a tier, not when it drops", () => {
		expect(newBadges({ goals: "silver", apps: "gold" }, { goals: "gold", apps: "bronze", mom: "bronze" })).toEqual([
			{ badgeKey: "goals", from: "silver", to: "gold" },
			{ badgeKey: "mom", from: null, to: "bronze" },
		]);
		expect(badgeTierIndex(undefined)).toBe(-1);
	});

	test("a record is broken when its value changes, and a brand new record is not", () => {
		const before = { a: { holder: "Old Holder", value: "41" }, b: { holder: "Same", value: "7" } };
		expect(changedRecords(before, { a: { holder: "New Holder", value: "42" }, b: { holder: "Same", value: "7" }, c: { holder: "New", value: "1" } })).toEqual({ a: before.a });
	});

	test("entrances play once per visit", () => {
		expect(claimEntrance("chart")).toBe(true);
		expect(claimEntrance("chart")).toBe(false);
	});

	test("the day changes at local midnight", () => {
		expect(localDayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
		expect(localDayKey(new Date(2026, 0, 6, 0, 0))).toBe("2026-01-06");
	});
});

describe("drawing helpers", () => {
	test("rolling digits land on the new value and leave punctuation alone", () => {
		for (const [from, to] of [[null, "1,984"], ["98", "102"], ["63%", "7%"]] as const) {
			const landed = planRoll(from, to).map((d) => (/\d/.test(d.char) ? String((d.from + d.steps) % 10) : d.char)).join("");
			expect(landed).toBe(to);
		}
	});

	test("a slice covering everything is still a drawable arc", () => {
		expect(slicePath(0, 1)).not.toMatch(/NaN/);
		const [start, end] = [slicePath(0, 1).match(/^M(\S+ \S+)A/)?.[1], slicePath(0, 1).match(/1 1 (\S+ \S+)L/)?.[1]];
		expect(start).not.toBe(end);
	});

	test("initials", () => {
		expect(initialsOf("Luke Bangs")).toBe("LB");
		expect(initialsOf("Pele")).toBe("P");
		expect(initialsOf(undefined)).toBe("?");
	});
});

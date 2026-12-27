/** @jest-environment jsdom */
import { bestTag } from "@/components/motion/SpringBar";
import { CUT_PX, isCut } from "@/lib/motion/cut";
import { monthsUpTo, startVerdict, wheelYears } from "@/lib/motion/pickHelpers";
import { cellNumber, nextSort, sortOrder } from "@/lib/motion/sortStats";
import { readWrappedSpeed, remainingAtSpeed, saveWrappedSpeed, WRAPPED_SPEEDS } from "@/lib/wrapped/slideAutoplay";

describe("sorting the stats table", () => {
	it("reads the number out of a cell", () => {
		expect(cellNumber("1,234 mins")).toBe(1234);
		expect(cellNumber("61.5%")).toBe(61.5);
		expect(cellNumber("-3")).toBe(-3);
		expect(cellNumber("N/A")).toBeNull();
	});
	it("goes biggest first, then turns round, with N/A always last", () => {
		const cells = [{ name: "Goals", value: "9" }, { name: "Rate", value: "N/A" }, { name: "Apps", value: "1,068" }];
		const first = nextSort(null, "value");
		expect(sortOrder(cells, first)).toEqual([2, 0, 1]);
		expect(sortOrder(cells, nextSort(first, "value"))).toEqual([0, 2, 1]);
		expect(sortOrder(cells, nextSort(first, "stat"))).toEqual([2, 0, 1]);
	});
});

describe("scene helpers", () => {
	it("flips back through the months, across the new year", () => {
		expect(monthsUpTo("November", 3)).toEqual(["January", "December", "November"]);
		expect(monthsUpTo("??", 3)).toEqual(["??"]);
	});
	it("says what starting is worth, in the points shown on the board", () => {
		expect(startVerdict(59, 9, 61.4, 43.6)).toEqual({ headline: "+17%", text: "more wins when starting" });
		expect(startVerdict(5, 9, 40, 60).headline).toBe("-20%");
		expect(startVerdict(5, 0, 40, 0).headline).toBeNull();
		expect(startVerdict(0, 5, 0, 40).headline).toBeNull();
	});
	it("ends the wheel on this year or season", () => {
		expect(wheelYears("2026").slice(-2)).toEqual(["2025", "2026"]);
		expect(wheelYears("2025/26", 3)).toEqual(["2023/24", "2024/25", "2025/26"]);
		expect(wheelYears("All time")).toEqual(["All time"]);
	});
	it("does not call the most goals conceded a best", () => {
		expect(bestTag("goals", true)).toBe("Your best");
		expect(bestTag("conceded", true)).toBe("Most");
	});
	it("tells a cut from a tap", () => {
		expect(isCut({ x: 0, y: 0 }, { x: 6, y: 4 })).toBe(false);
		expect(isCut({ x: 0, y: 0 }, { x: 0, y: CUT_PX })).toBe(true);
	});
});

describe("Wrapped speed", () => {
	it("keeps the same share of the slide when the speed changes", () => {
		expect(remainingAtSpeed(WRAPPED_SPEEDS.normal / 2, "normal", "fast")).toBe(WRAPPED_SPEEDS.fast / 2);
	});
	it("remembers the choice and ignores nonsense", () => {
		saveWrappedSpeed("fast");
		expect(readWrappedSpeed()).toBe("fast");
		window.localStorage.setItem("dorkinians-wrapped-speed", "warp");
		expect(readWrappedSpeed()).toBe("normal");
	});
});

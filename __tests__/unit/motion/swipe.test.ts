import { swipeDirection } from "@/lib/hooks/useSideSwipe";
import { weekParts } from "@/lib/motion/pickHelpers";
import { nextReplay } from "@/lib/motion/seen";

describe("swipeDirection", () => {
	it("moves on for a clear swipe left and back for a clear swipe right", () => {
		expect(swipeDirection({ x: -80, y: 10 })).toBe(1);
		expect(swipeDirection({ x: 80, y: -10 })).toBe(-1);
	});
	it("ignores scrolling, wobbles and diagonals", () => {
		expect(swipeDirection({ x: 12, y: 300 })).toBe(0);
		expect(swipeDirection({ x: 45, y: 0 })).toBe(0);
		expect(swipeDirection({ x: 80, y: 60 })).toBe(0);
	});
});

describe("weekParts", () => {
	it("adds up each stat over the week, drops zeros and leaves deductions to the end", () => {
		expect(
			weekParts([
				[{ stat: "Minutes played", points: 2 }, { stat: "Yellow cards", points: -1 }, { stat: "Saves", points: 0 }],
				[{ stat: "Minutes played", points: 2 }, { stat: "Goals scored", points: 10, value: 2 }],
			]),
		).toEqual([
			{ label: "Minutes played", points: 4, count: 0 },
			{ label: "Goals scored", points: 10, count: 2 },
			{ label: "Yellow cards", points: -1, count: 0 },
		]);
	});
});

it("never gives the same replay number twice", () => {
	expect(nextReplay()).not.toBe(nextReplay());
});

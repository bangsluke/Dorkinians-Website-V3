import { slamAt } from "@/components/motion/TopFive";
import { glideTime } from "@/lib/motion/glide";
import { frames } from "@/lib/motion/grow";
import { passTimes } from "@/lib/motion/passBall";
import { rowFor } from "@/lib/motion/pour";
import { pushShare, shoves } from "@/lib/motion/push";
import { partWay } from "@/lib/motion/tipCount";

describe("push for the line", () => {
	it("gives the better player more ground, and shares it when they are level", () => {
		expect(pushShare(60, 40, true)).toBeCloseTo(0.6);
		expect(pushShare(60, 40, false)).toBeCloseTo(0.4);
		expect(pushShare(8, 8, true)).toBe(0.5);
		expect(pushShare(0, 0, false)).toBe(0.5);
	});
	it("always leaves room for both numbers, below zero included", () => {
		for (const [a, b] of [[0, 90], [90, 0], [-12, 5], [5, -12]]) {
			for (const higher of [true, false]) {
				const share = pushShare(a, b, higher);
				expect(share).toBeGreaterThanOrEqual(0.14);
				expect(share).toBeLessThanOrEqual(0.861);
				expect(share > 0.5).toBe(higher ? a > b : a < b);
			}
		}
	});
	it("starts in the middle and settles where it should", () => {
		const s = shoves(0.7);
		expect(s[0]).toBe(0.5);
		expect(s[1]).toBeLessThan(0.5);
		expect(s[s.length - 1]).toBe(0.7);
	});
});

describe("counting in a chart's box", () => {
	it("keeps commas and decimal places, and ends on the real text", () => {
		expect(partWay(" 1,320", 0.5)).toBe(" 660");
		expect(partWay("12,240 minutes", 0.5)).toBe("6,120 minutes");
		expect(partWay("7.4", 0.5)).toBe("3.7");
		expect(partWay("62%", 0)).toBe("0%");
		expect(partWay("1,320.55", 1)).toBe("1,320.55");
	});
	it("leaves seasons and formations alone", () => {
		expect(partWay("2024/25", 0.5)).toBe("2024/25");
		expect(partWay("4-4-2", 0.5)).toBe("4-4-2");
	});
});

describe("timings", () => {
	it("counts the Top 5 down with the winner last", () => {
		const at = [0, 1, 2, 3, 4].map((p) => slamAt(p, 5));
		expect([...at].sort((a, b) => b - a)).toEqual(at);
		// No empty wait before the winner: every place lands at the same pace.
		expect(at[0] - at[1]).toBe(at[1] - at[2]);
		expect(slamAt(0, 1)).toBe(slamAt(4, 5));
	});
	it("never keeps anyone waiting long", () => {
		expect(glideTime(100)).toBeLessThan(glideTime(1000));
		expect(glideTime(500000)).toBe(1700);
		for (const n of [1, 5, 10, 60]) expect(Math.max(...passTimes(n))).toBeLessThanOrEqual(2500);
	});
});

describe("tiles into rows", () => {
	const rows = [
		{ icon: "goals.svg", name: "Goals", value: "58" },
		{ icon: "goals.svg", name: "All Goals", value: "63" },
		{ icon: "mins.svg", name: "Minutes played", value: "12,240 mins" },
	];
	it("goes by name, then by icon and number, and never uses a row twice", () => {
		expect(rowFor({ icon: "goals.svg", name: "All Goals", value: "63" }, rows, new Set())).toBe(1);
		expect(rowFor({ icon: "mins.svg", name: "Mins", value: "12,240" }, rows, new Set())).toBe(2);
		expect(rowFor({ icon: "mins.svg", name: "Mins", value: "12,240" }, rows, new Set([2]))).toBe(-1);
		expect(rowFor({ icon: "win.svg", name: "Wins", value: "63" }, rows, new Set())).toBe(-1);
	});
});

describe("pop-ups growing from a tap", () => {
	const screen = { left: 0, top: 0, width: 390, height: 844 };
	it("opens a full-screen one from exactly the row", () => {
		const [small] = frames({ left: 20, top: 300, width: 350, height: 60 }, screen, true);
		expect(small.clipPath).toBe("inset(300px 20px 484px 20px round 12px)");
	});
	it("moves a small one from the middle of the button", () => {
		const [small, big] = frames({ left: 100, top: 100, width: 100, height: 40 }, { left: 45, top: 322, width: 300, height: 200 }, false);
		expect(small.transform).toBe("translate(-45px, -302px) scale(0.200)");
		expect(big.transform).toBe("none");
	});
});

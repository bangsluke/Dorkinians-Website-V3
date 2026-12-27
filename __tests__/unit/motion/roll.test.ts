import { planRoll, reelFor } from "@/lib/motion/roll";

describe("rolling numbers", () => {
	it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])("stops a Wrapped reel on %i after a full turn", (digit) => {
		const reel = reelFor(digit);
		expect(reel[reel.length - 1]).toBe(digit);
		expect(reel.length).toBeGreaterThan(10);
	});

	it.each([
		[null, "1,206"],
		["99", "100"],
		["412", "38"],
		["7.2", "8.0"],
	])("lands every digit when rolling from %s to %s", (from, to) => {
		const landed = planRoll(from, to).map((d) => (/\d/.test(d.char) ? String((d.from + d.steps) % 10) : d.char));
		expect(landed.join("")).toBe(to);
	});
});

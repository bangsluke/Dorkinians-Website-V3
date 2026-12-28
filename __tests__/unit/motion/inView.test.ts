import { nextEncore, pickEncore } from "@/lib/motion/encore";
import { enoughShowing } from "@/lib/motion/inView";

describe("when an entrance starts", () => {
	test("a sliver at the bottom edge is not enough", () => {
		expect(enoughShowing(20, 400, 680)).toBe(false);
		expect(enoughShowing(1, 60, 680)).toBe(false);
	});
	test("most of a short section, or about a third of the screen for a tall one", () => {
		expect(enoughShowing(60, 100, 680)).toBe(true);
		expect(enoughShowing(150, 3000, 680)).toBe(false);
		expect(enoughShowing(204, 3000, 680)).toBe(true);
	});
	test("one that has been scrolled past does not stay blank", () => {
		expect(enoughShowing(40, 400, 680, true)).toBe(true);
	});
	test("a section with nothing in it yet waits", () => {
		expect(enoughShowing(0, 0, 680)).toBe(false);
	});
});

describe("small follow-ups", () => {
	test("come about every 15 seconds", () => {
		expect(nextEncore(() => 0)).toBe(13500);
		expect(nextEncore(() => 0.999)).toBeLessThan(16500);
	});
	test("never pick the same one twice running unless it is the only one", () => {
		expect(pickEncore(["a", "b"], "a", () => 0)).toBe("b");
		expect(pickEncore(["a"], "a", () => 0)).toBe("a");
		expect(pickEncore([], null)).toBeNull();
	});
});

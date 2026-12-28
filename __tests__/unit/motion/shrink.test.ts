import { shrinkOf } from "@/lib/motion/shrink";

describe("shrinkOf", () => {
	it("is full size at the top of the page and past it", () => {
		expect(shrinkOf(0, 120)).toEqual({ scale: 1, opacity: 1 });
		expect(shrinkOf(-40, 120)).toEqual({ scale: 1, opacity: 1 });
	});
	it("shrinks as fast as the page moves, so its top edge stays still", () => {
		const { scale } = shrinkOf(30, 120);
		expect(120 - 30 - 120 * scale).toBeCloseTo(0);
	});
	it("has gone once its own height has scrolled by", () => {
		expect(shrinkOf(500, 120)).toEqual({ scale: 0, opacity: 0 });
	});
	it("does nothing before it has a height", () => {
		expect(shrinkOf(50, 0)).toEqual({ scale: 1, opacity: 1 });
	});
});

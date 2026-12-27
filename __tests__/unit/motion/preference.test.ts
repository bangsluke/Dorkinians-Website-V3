/** @jest-environment jsdom */
import { getMotionLevel, MOTION_LEVEL_KEY, setMotionLevel, __resetMotionLevelForTests } from "@/lib/motion/preference";

describe("animation setting", () => {
	beforeEach(() => {
		window.localStorage.clear();
		__resetMotionLevelForTests();
	});

	test("defaults to full and remembers calm", () => {
		expect(getMotionLevel()).toBe("full");
		setMotionLevel("calm");
		expect(getMotionLevel()).toBe("calm");
		__resetMotionLevelForTests();
		expect(window.localStorage.getItem(MOTION_LEVEL_KEY)).toBe("calm");
		expect(getMotionLevel()).toBe("calm");
	});

	test("an unknown stored value is treated as full", () => {
		window.localStorage.setItem(MOTION_LEVEL_KEY, "sideways");
		expect(getMotionLevel()).toBe("full");
	});
});

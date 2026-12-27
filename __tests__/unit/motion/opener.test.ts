import { openerCoverScript, openerKind } from "@/lib/motion/opener";

const opened = { today: "2026-12-27", seenDay: "2026-12-27", openedHere: true, navigation: "navigate" };

describe("openerKind", () => {
	test("plays in full the first time each day, however the page was reached", () => {
		expect(openerKind({ ...opened, seenDay: "2026-12-26" })).toBe("full");
		expect(openerKind({ ...opened, seenDay: null, openedHere: false })).toBe("full");
	});
	test("plays quickly every later time the app is opened or reloaded", () => {
		expect(openerKind(opened)).toBe("quick");
		expect(openerKind({ ...opened, navigation: "reload" })).toBe("quick");
	});
	test("stays out of the way when moving around the site or going back", () => {
		expect(openerKind({ ...opened, openedHere: false })).toBeNull();
		expect(openerKind({ ...opened, navigation: "back_forward" })).toBeNull();
	});
});

test("the cover script is valid JavaScript and only covers a device on this version", () => {
	const script = openerCoverScript("3.7.2");
	expect(() => new Function(script)).not.toThrow();
	expect(script).toContain('!=="3.7.2"');
});

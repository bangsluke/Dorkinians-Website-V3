import fs from "node:fs";
import path from "node:path";
import { statIconSrc } from "@/lib/motion/statIcons";
import { RESULT_COLOURS, resultColour } from "@/lib/motion/resultColours";
import { properName } from "@/lib/profile/slug";

const root = process.cwd();
const read = (file: string): string => fs.readFileSync(path.join(root, file), "utf8");
const walk = (dir: string): string[] => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const pages = ["stats", "club-info", "totw", "profile", "maps", "motion", "chatbot"].flatMap((d) => walk(`components/${d}`)).filter((f) => f.endsWith(".tsx") && !/Shareable/.test(f));
const house = read("app/house.css");

it("has the same three result colours in the stylesheet and in the charts", () => {
	expect(house).toContain(`--won: ${RESULT_COLOURS.W}; --drew: ${RESULT_COLOURS.D}; --lost: ${RESULT_COLOURS.L};`);
	for (const o of ["W", "D", "L"] as const) {
		expect(resultColour(o, true)).toBe(RESULT_COLOURS[o]);
		expect(resultColour(o, false)).not.toBe(RESULT_COLOURS[o]);
	}
});

it("brings every tiny text size used on a page up to 12px", () => {
	const sizes = new Set(pages.flatMap((f) => [...read(f).matchAll(/(?<!:)\btext-\[([\d.]+)(px|rem)\]/g)].filter((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1) < 12).map((m) => m[0])));
	const covered = [...house.matchAll(/\[class\*="(text-\[[^"]+)"\]/g)].map((m) => m[1]);
	expect(sizes.size).toBeGreaterThan(0);
	expect([...sizes].filter((s) => !covered.some((c) => s.startsWith(c)))).toEqual([]);
});

it("has no text under 12px in the animation stylesheets, apart from lettering drawn into a picture", () => {
	// The kit label, the calendar and other things that are pictures of objects are left out by name
	const small = ["motion", "scenes", "touches", "picks", "house"].flatMap((f) => [...read(`app/${f}.css`).matchAll(/^([^{}\n]+)\{[^}]*font-size: (\d+(?:\.\d+)?)px/gm)].filter((m) => Number(m[2]) < 12).map((m) => `${m[1].trim()} ${m[2]}`));
	expect(small).toEqual([]);
});

it("gives every section heading the one style", () => {
	const loose = pages.flatMap((f) => [...read(f).matchAll(/<h3[^>]*className='([^']*)'/g)].filter((m) => /font-semibold/.test(m[1]) && /text-white/.test(m[1]) && /md:text-base/.test(m[1]) && !/(section|sub)-title/.test(m[1])).map((m) => `${f}: ${m[1]}`));
	expect(loose).toEqual([]);
});

it("uses a different line-drawn icon for every stat", () => {
	const names = [...new Set([...read("config-and-release/config.ts").matchAll(/iconName: ["']([\w-]+)["']/g)].map((m) => m[1]))];
	expect(names.length).toBeGreaterThan(30);
	const missing = names.filter((n) => !fs.existsSync(path.join(root, "public", statIconSrc(n, true))));
	expect(missing).toEqual([]);
	const drawings = walk("public/stat-icons/line").map(read);
	expect(new Set(drawings).size).toBe(drawings.length);
	expect(drawings.every((d) => d.includes("#f9ed32"))).toBe(true);
});

it("keeps the icons older devices had", () => {
	expect(statIconSrc("Goals", false)).not.toContain("/line/");
	expect(statIconSrc("Goals", true)).toContain("/line/");
});

it("writes names from an address properly", () => {
	expect(properName("luke bangs")).toBe("Luke Bangs");
	expect(properName("sean o'brien-smith")).toBe("Sean O'Brien-Smith");
	expect(properName("Ben McMarlow")).toBe("Ben McMarlow");
});

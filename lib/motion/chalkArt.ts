/**
 * Chalk outlines of the graphics, for the loading pages (components/skeletons/Sketches.tsx). Each is measured from the
 * graphic it stands in for, 336 wide (a card's inside on a phone), and returned as one SVG path.
 */
const n = (v: number): number => Math.round(v * 10) / 10;
/** A little off true, the same way every time, so the server and the browser draw the same picture. */
const off = (a: number, b: number, much = 0.9): number => Math.sin(a * 12.9 + b * 78.2) * much;

export function line(x1: number, y1: number, x2: number, y2: number): string {
	const mx = (x1 + x2) / 2 + off(x1, y2, 1.4);
	const my = (y1 + y2) / 2 + off(y1, x2, 1.4);
	return `M${n(x1 + off(x1, y1))} ${n(y1 + off(y1, x1))}Q${n(mx)} ${n(my)} ${n(x2 + off(x2, y1))} ${n(y2 + off(y2, x1))}`;
}
export const box = (x: number, y: number, w: number, h: number): string => line(x, y, x + w, y) + line(x + w, y - 1, x + w, y + h) + line(x + w + 1, y + h, x, y + h) + line(x, y + h + 1, x, y);
export function ring(cx: number, cy: number, r: number, from = 0, to = 360): string {
	const parts = Math.max(3, Math.round((to - from) / 24));
	return Array.from({ length: parts + 1 }, (_, i) => {
		const a = ((from + ((to - from) * i) / parts) * Math.PI) / 180;
		const far = r + off(i, r, Math.min(1, r / 20));
		return `${i ? "L" : "M"}${n(cx + Math.sin(a) * far)} ${n(cy - Math.cos(a) * far)}`;
	}).join("");
}
/** Words, scribbled. x is the left edge. */
export function words(x: number, y: number, w: number): string {
	const loops = Math.max(2, Math.round(w / 7));
	const each = w / loops;
	return `M${n(x)} ${n(y)}${Array.from({ length: loops }, (_, i) => `q${n(each / 4)} ${i % 3 === 1 ? -9 : -7} ${n(each / 2)} 0t${n(each / 2)} 0`).join("")}`;
}
export const wordsMid = (cx: number, y: number, w: number): string => words(cx - w / 2, y, w);
const many = (count: number, draw: (i: number) => string): string => Array.from({ length: count }, (_, i) => draw(i)).join("");
const face = (cx: number, cy: number, r: number): string => ring(cx, cy, r) + ring(cx, cy - r * 0.18, r * 0.36) + ring(cx, cy + r * 0.86, r * 0.62, -62, 62);

/** Axes with a scribble at each mark. */
const axes = (top: number, base: number, left: number, marks: number, along: number[]): string =>
	line(left, top, left, base) + line(left, base, 330, base) + many(marks, (i) => { const y = top + ((base - top) * i) / (marks - 1); return words(left - 26, y + 2, 16) + line(left - 5, y, left, y); }) + along.map((x) => wordsMid(x, base + 15, 32)).join("");

export function bars(tops: number[], { top = 24, base = 191, left = 40 } = {}): string {
	const each = (290 - (left - 40)) / tops.length;
	const wide = each * 0.8;
	return axes(top, base, left, 5, tops.map((_, i) => left + 4 + each * i + wide / 2).filter((_, i) => tops.length < 6 || i % 2 === 1)) + many(tops.length, (i) => box(left + 4 + each * i, base - (base - top) * tops[i], wide, (base - top) * tops[i]));
}
export const SEASON_BARS = [0.68, 0.93, 0.61, 0.86, 0.54, 0.79, 0.47, 0.72];
export const TEAM_BARS = [0.93, 0.61, 0.86, 0.54];

const curve = (points: [number, number][]): string => points.reduce((d, [x, y], i) => d + (i === 0 ? `M${x} ${y}` : `Q${n((points[i - 1][0] + x) / 2)} ${n(points[i - 1][1])} ${n((points[i - 1][0] + x) / 2)} ${n((points[i - 1][1] + y) / 2)}T${x} ${y}`), "");
export const formChart = (): string => wordsMid(100, 10, 90) + wordsMid(236, 10, 90) + wordsMid(168, 30, 44) + axes(50, 222, 28, 6, [46, 104, 168, 234, 302]) + curve([[28, 118], [90, 76], [150, 130], [208, 190], [264, 150], [322, 76]]) + many(12, (i) => ring(40 + i * 25, 132 + Math.sin(i * 1.9) * 52, 4));

export const resultsRing = (): string => ring(168, 104, 88) + ring(168, 104, 56) + line(168, 48, 168, 16) + line(144, 154, 130, 183) + line(113, 95, 81, 88) + wordsMid(168, 104, 34) + wordsMid(168, 122, 28) + many(3, (i) => ring(50 + i * 92, 221, 4) + words(60 + i * 92, 224, 48));

const area = (x: number, y: number, w: number, h: number): string => box(x, y, w, h);
export const pitchMap = (): string => box(18, 0, 300, 365) + box(28, 10, 280, 345) + line(28, 182, 308, 182) + ring(168, 182, 42) + area(93, 10, 150, 60) + area(93, 295, 150, 60) + [60, 152, 246, 326].map((y) => words(128, y + 6, 50) + words(182, y + 8, 28)).join("") + wordsMid(168, 392, 176);
export const subsBoard = (): string => box(32, 14, 272, 164) + box(38, 20, 260, 152) + wordsMid(108, 86, 70) + wordsMid(108, 92, 66) + wordsMid(108, 130, 40) + wordsMid(240, 86, 32) + wordsMid(240, 130, 50) + line(161, 178, 161, 220) + line(175, 178, 175, 220) + wordsMid(168, 238, 52) + wordsMid(168, 266, 136) + wordsMid(168, 292, 230);

const splitRow = (y: number): string => box(0, y, 336, 38) + box(12, y + 13, 11, 11) + words(34, y + 22, 52) + words(200, y + 22, 26) + words(252, y + 22, 72);
export const gameSplit = (): string => box(0, 0, 336, 45) + line(200, 0, 200, 45) + line(274, 0, 274, 45) + wordsMid(100, 25, 28) + wordsMid(237, 25, 20) + wordsMid(305, 25, 20) + [58, 104, 150].map(splitRow).join("") + box(0, 206, 336, 45) + line(180, 206, 180, 251) + wordsMid(90, 231, 22) + wordsMid(258, 231, 22) + [264, 310].map(splitRow).join("") + [54, 168, 282].map((x) => wordsMid(x, 386, 46) + wordsMid(x, 390, 42) + wordsMid(x, 414, 62)).join("");
export const homeAwayPitch = (): string => box(0, 0, 336, 156) + line(168, 0, 168, 156) + ring(168, 78, 31) + [84, 252].map((x) => wordsMid(x, 48, 36) + wordsMid(x, 78, 74) + wordsMid(x, 86, 70) + wordsMid(x, 112, 62)).join("") + [0, 1, 2].map((i) => words(0, 188 + i * 56, 56) + words(216, 188 + i * 56, 118) + box(0, 202 + i * 56, 336, 14)).join("") + [84, 252].map((x) => wordsMid(x, 366, 60) + wordsMid(x, 372, 56) + wordsMid(x, 394, 62)).join("");

export function partnerFan(): string {
	const at = [[46, 86], [96, 50], [161, 37], [226, 50], [276, 86]];
	return box(0, 0, 336, 170) + ring(161, 170, 58, -88, 88) + ring(161, 134, 19) + at.map(([x, y]) => ring(x, y, 15) + wordsMid(x, y - 20, 40) + line(x + (161 - x) * 0.2, y + (134 - y) * 0.2, x + (161 - x) * 0.78, y + (134 - y) * 0.78)).join("") + many(7, (i) => box(0, 180 + i * 41, 336, 33) + words(12, 200 + i * 41, 94) + words(212, 200 + i * 41, 112));
}
export const impactBars = (): string => words(0, 12, 312) + box(34, 135, 102, 122) + box(200, 90, 102, 167) + face(251, 78, 24) + words(74, 104, 86) + words(76, 112, 80) + line(180, 91, 180, 134) + [85, 251].map((x) => wordsMid(x, 280, 48) + wordsMid(x, 300, 66)).join("") + words(0, 319, 178);

const goal = (h: number, ground: number): string => box(0, 0, 336, h) + line(0, ground, 336, ground);
export const cleanSheetGoal = (): string => goal(218, 154) + box(36, 28, 264, 142) + wordsMid(168, 78, 116) + wordsMid(168, 88, 112) + wordsMid(168, 98, 116) + wordsMid(168, 146, 154) + ring(282, 193, 14);
export const penaltyGoal = (): string => goal(233, 157) + box(29, 28, 278, 131) + many(6, (i) => line(68 + i * 40, 28, 68 + i * 40, 157)) + many(3, (i) => line(29, 60 + i * 32, 307, 60 + i * 32)) + ring(168, 78, 11) + box(152, 90, 32, 42) + line(152, 94, 138, 72) + line(184, 94, 198, 72) + wordsMid(168, 212, 186) + many(4, (i) => box(i * 86, 245, 78, 70) + wordsMid(39 + i * 86, 273, 26) + wordsMid(39 + i * 86, 301, 46)) + box(0, 326, 336, 132) + words(12, 350, 72) + words(164, 350, 160) + [377, 406].map((y) => words(12, y + 3, 66) + box(100, y - 9, 176, 17) + words(294, y + 3, 30)).join("") + wordsMid(168, 440, 156);
export const ukRoute = (): string => "M92 12L74 30 82 44 66 58 80 74 72 90 92 96 86 112 100 118 82 134 98 144 76 158 112 152 138 146 128 128 134 112 118 106 112 84 98 66 108 48 92 40 100 22Z" + "M62 98L40 106 34 126 46 146 66 138 72 118Z" + "M66 14C74 60 100 96 107 140" + words(174, 22, 68) + words(174, 28, 66) + words(174, 50, 96) + words(174, 88, 28) + words(174, 110, 84) + words(174, 142, 148) + words(174, 158, 18);
export const scatter = (): string => axes(14, 258, 62, 5, [62, 124, 185, 246, 306]) + many(4, (i) => line(62, 14 + i * 61, 306, 14 + i * 61)) + [[88, 20], [190, 20], [62, 54], [164, 54], [190, 88], [292, 88], [164, 122], [266, 122], [112, 160], [240, 196], [62, 258], [114, 258], [214, 258]].map(([x, y]) => ring(x, y, 9)).join("") + wordsMid(184, 292, 128) + line(12, 74, 12, 206);
export const fantasy = (): string => "M108 6L122 2 132 8 142 2 154 8 152 24 146 22 146 60 118 62 118 24 110 26Z" + words(166, 20, 66) + words(170, 46, 56) + words(0, 94, 136) + many(7, (i) => box(0, 105 + i * 46, 336, 38) + words(12, 127 + i * 46, 134) + words(286, 127 + i * 46, 38)) + box(0, 427, 336, 56) + words(14, 458, 60) + words(220, 452, 102) + words(220, 464, 98);
export const cards = (): string => box(58, 14, 52, 74) + box(226, 14, 52, 74) + [84, 252].map((x) => wordsMid(x, 130, 24) + wordsMid(x, 170, 66)).join("") + box(0, 185, 336, 42) + wordsMid(168, 210, 202) + wordsMid(168, 249, 152);
export const stopwatch = (): string => box(156, 0, 24, 24) + ring(168, 137, 104) + ring(168, 137, 95) + many(12, (i) => { const a = (i * Math.PI) / 6; return line(168 + Math.sin(a) * 76, 137 - Math.cos(a) * 76, 168 + Math.sin(a) * 88, 137 - Math.cos(a) * 88); }) + line(168, 137, 168, 68) + ring(168, 137, 6) + wordsMid(168, 180, 88) + wordsMid(168, 202, 48);
export const flame = (): string => "M82 4C76 26 58 32 58 54C58 68 68 74 82 74S106 68 106 52C106 40 98 34 96 22C92 30 88 32 86 30C88 20 86 12 82 4Z" + ring(82, 53, 14) + wordsMid(82, 90, 70) + wordsMid(82, 107, 86) + wordsMid(82, 123, 80);
/** One season of games, a bar for each. Every season is a different shape. */
export const gameBars = (season: number): string => many(22, (i) => { const h = 14 + ((i * 7 + season * 5) % 11) * 2.4; return line(4 + i * 9.8, 43, 4 + i * 9.8, 43 - h) + line(9 + i * 9.8, 43, 9 + i * 9.8, 43 - h) + line(4 + i * 9.8, 43 - h, 9 + i * 9.8, 43 - h); });
export const medals = (): string => [[56, 14], [168, 14], [280, 14], [112, 187], [224, 187]].map(([x, y]) => line(x - 20, y, x - 7, y + 58) + line(x - 8, y, x - 1, y + 58) + line(x + 8, y, x + 1, y + 58) + line(x + 20, y, x + 7, y + 58) + ring(x, y + 88, 30) + wordsMid(x, y + 90, 22) + wordsMid(x, y + 138, 70)).join("");
export const honours = (): string => box(0, 0, 336, 332) + box(7, 7, 322, 318) + ring(168, 50, 27) + ring(168, 50, 19) + wordsMid(168, 98, 136) + many(5, (i) => words(16, 138 + i * 40, 46) + words(220, 138 + i * 40, 100) + line(16, 154 + i * 40, 320, 154 + i * 40));

export const formations = (): string => [0, 172].map((x) => box(x, 0, 164, 206) + line(x, 158, x + 164, 158) + line(x, 126, x + 164, 126) + box(x + 44, 0, 76, 22) + [[64, 100], [36, 66, 100, 132], [36, 66, 100, 132], [82]].map((row, r) => row.map((c) => ring(x + c, 37 + r * 34, 7)).join("")).join("") + words(x + 10, 184, 58) + words(x + 96, 178, 58) + words(x + 98, 196, 54)).join("") + box(0, 218, 336, 97) + words(13, 238, 88) + words(13, 260, 38) + words(13, 280, 296) + words(13, 298, 46);
export const goalsFor = (): string => words(0, 18, 66) + words(0, 24, 62) + words(270, 18, 66) + words(274, 24, 62) + words(0, 46, 40) + words(0, 64, 80) + words(280, 46, 56) + words(256, 64, 80) + wordsMid(168, 32, 48) + wordsMid(168, 58, 86) + box(0, 85, 336, 23) + ring(192, 97, 16);
export const gauge = (): string => ring(67, 85, 58, -90, 90) + ring(67, 85, 47, -90, 90) + line(9, 85, 20, 85) + line(114, 85, 125, 85) + line(67, 85, 67, 32) + ring(67, 85, 4) + words(152, 28, 86) + words(152, 62, 80) + words(152, 96, 164);
export const people = (): string => { const counts = [18, 13, 15, 14, 9, 10, 2, 1, 11, 2]; const tops = [0, 0, 89, 154, 218, 283, 348, 413, 476, 540]; return tops.map((y, i) => (i === 1 ? "" : words(0, y + 12, 128) + words(304, y + 12, 30)) + many(counts[i], (k) => ring(9 + k * 18.7, y + (i === 1 ? 57 : 31), 4) + ring(9 + k * 18.7, y + (i === 1 ? 72 : 46), 9, -80, 80) + line(k * 18.7, y + (i === 1 ? 71 : 45), 18 + k * 18.7, y + (i === 1 ? 71 : 45)))).join("") + words(0, 618, 132); };
export const streakRuns = (): string => many(5, (i) => { const y = i * 98; const at = [96, 142, 70, 52, 310][i]; return words(2, y + 14, 86) + words(250, y + 14, 80) + box(4, y + 36, at - 14, 8) + `M${at} ${y + 22}c-4 10-13 12-13 22a13 13 0 0 0 26 0c0-8-6-10-6-16-3 4-5 4-7-6Z` + line(at + 18, y + 40, 330, y + 40) + words(2, y + 72, 196); });
export const finishTable = (): string => wordsMid(168, 12, 140) + words(0, 50, 170) + words(0, 74, 130) + words(0, 80, 126) + ring(290, 84, 43) + ring(290, 84, 34) + wordsMid(290, 88, 34);
export const finishLine = (): string => words(0, 12, 106) + words(0, 32, 326) + words(0, 50, 72) + many(10, (i) => words(16, 82 + i * 20, 12) + line(36, 80 + i * 20, 330, 80 + i * 20)) + curveTo([[48, 200], [85, 260], [121, 260], [158, 140], [194, 260], [230, 220], [266, 80], [303, 240]]) + many(4, (i) => wordsMid(48 + i * 73, 296, 26)) + wordsMid(168, 324, 178) + wordsMid(168, 330, 174) + wordsMid(168, 354, 58);
const curveTo = (points: [number, number][]): string => points.map(([x, y], i) => (i ? line(points[i - 1][0], points[i - 1][1], x, y) : "") + ring(x, y, 5)).join("");

export function radar(cy = 156, r = 112): string {
	const sides = 9;
	const at = (i: number, k: number): [number, number] => [168 + Math.sin((i * 2 * Math.PI) / sides) * r * k, cy - Math.cos((i * 2 * Math.PI) / sides) * r * k];
	return [1, 0.66, 0.33].map((k) => many(sides, (i) => line(...at(i, k), ...at(i + 1, k)))).join("") + many(sides, (i) => line(168, cy, ...at(i, 1))) + many(sides, (i) => { const [x, y] = at(i, 1.12); return wordsMid(Math.min(300, Math.max(36, x)), y + 4, 58); });
}
export function distribution(): string {
	const ends = [17, 55, 98, 141, 183, 223, 259, 291];
	const wide = [13, 17, 21, 20, 18, 14, 11, 7];
	return wordsMid(168, 18, 72) + box(107, 26, 122, 19) + ends.map((x, i) => { const from = 107 + 15.2 * i; return `M${n(from)} 46C${n(from)} 110 ${x} 120 ${x} 216M${n(from + 15)} 46C${n(from + 15)} 110 ${x + wide[i]} 120 ${x + wide[i]} 216` + box(x, 216, wide[i], 18) + wordsMid(x + wide[i] / 2, 262, 16) + wordsMid(x + wide[i] / 2, 278, 18); }).join("");
}
export const tenure = (): string => { const h = [160, 98, 62, 45, 29, 19, 13, 16, 6, 5]; return h.map((v, i) => box(5 + i * 33.6, 233 - v, 28, v) + wordsMid(19 + i * 33.6, 226 - v, 16) + wordsMid(19 + i * 33.6, 250, 8)).join("") + ring(187, 183, 16) + wordsMid(168, 270, 82) + wordsMid(168, 300, 262); };
export const positions = (): string => box(0, 0, 336, 330) + [82, 164, 247].map((y) => line(0, y, 336, y)).join("") + box(88, 0, 160, 42) + box(88, 288, 160, 42) + ring(168, 164, 46) + [41, 123, 205, 288].map((y, i) => words(14, y + 4, 62) + words(250 + i * 6, y + 2, 72 - i * 6) + words(250 + i * 6, y + 10, 70 - i * 6)).join("") + line(226, 82, 226, 164) + line(62, 164, 62, 247);
export const pairs = (): string => many(8, (i) => box(0, i * 92, 336, 84) + words(12, i * 92 + 20, 10) + face(114, i * 92 + 30, 21) + face(222, i * 92 + 30, 21) + box(136, i * 92 + 14, 64, 33) + wordsMid(168, i * 92 + 70, 208));

export const podium = (): string => `M172 48l-5-20 12 9 9-14 9 14 12-9-5 20Z` + face(188, 72, 30) + face(68, 112, 25) + face(302, 140, 24) + [[68, 151, 60], [188, 118, 40], [302, 178, 46]].map(([x, y, w]) => wordsMid(x, y, w) + wordsMid(x, y + 16, w * 0.6)).join("") + box(4, 184, 106, 104) + box(136, 146, 106, 142) + box(248, 210, 106, 78) + line(0, 290, 358, 290) + wordsMid(57, 216, 22) + wordsMid(189, 180, 22) + wordsMid(301, 242, 22) + wordsMid(179, 312, 246);
export const cup = (): string => "M32 10H88V40C88 62 74 74 60 76 46 74 32 62 32 40ZM32 20H10V36C10 48 22 54 34 54M88 20H110V36C110 48 98 54 86 54M54 76V92H66V76M44 92H76V108H44Z";
export const captain = (): string => face(26, 26, 25);
export const starMan = (): string => box(4, 4, 168, 232) + line(4, 44, 172, 44) + words(16, 28, 142) + words(16, 34, 138) + box(18, 54, 140, 140) + face(88, 122, 48) + ring(138, 66, 24) + wordsMid(138, 72, 26) + words(16, 214, 96) + words(16, 220, 92);
export const ticket = (): string => box(4, 4, 302, 106) + ring(236, 4, 9, 90, 270) + ring(236, 110, 9, -90, 90) + line(236, 14, 236, 100) + ring(44, 57, 31) + ring(44, 57, 22) + words(90, 34, 56) + words(90, 58, 74) + words(90, 64, 72) + words(90, 86, 130) + words(90, 92, 128) + [36, 60, 84].map((y) => words(250, y, 44)).join("");
export const shirt = (): string => "M10 9L22 3Q28 8 36 3L48 9 45 22 40 20 40 49H18V20L13 22Z";
export const progress = (): string => axes(14, 250, 34, 6, [70, 134, 198, 262, 316]) + many(4, (t) => many(6, (i) => line(34 + i * 49, 40 + t * 54 + Math.sin(i * 2 + t) * 20, 83 + i * 49, 40 + t * 54 + Math.sin(i * 2 + 2 + t) * 20)));
export const wrapped = (): string => ring(153, 49, 48) + ring(153, 49, 36) + ring(153, 49, 14) + many(4, (i) => words(24, 124 + i * 8, 262)) + line(0, 188, 306, 188) + many(5, (i) => words(24, 230 + i * 9, 262)) + line(0, 304, 306, 304) + many(5, (i) => words(28, 350 + i * 7, 252)) + wordsMid(153, 416, 186);

/** @jest-environment jsdom */
import { boxes, device, drawn, moves, resetDevice, scrollIntoSight, visited } from "../../mocks/motionDom";
import fs from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);

import GamesLeft, { showGamesLabel, useGamesLeft } from "@/components/filters/GamesLeft";
import PartnershipPasses, { surname } from "@/components/motion/PartnershipPasses";
import Reveal from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { mostTag } from "@/components/motion/SpringBar";
import { askFly } from "@/lib/motion/askFly";
import { flyChips } from "@/lib/motion/chips";
import { crowThen } from "@/lib/motion/crow";
import { useCut } from "@/lib/motion/cut";
import { startDepth } from "@/lib/motion/depth";
import { startEncores } from "@/lib/motion/encore";
import { foldFlaps } from "@/lib/motion/flaps";
import { landFlight, launchName, launchPhoto, rememberPress } from "@/lib/motion/flight";
import { glideTo } from "@/lib/motion/glide";
import { growFrom, shrinkBack } from "@/lib/motion/grow";
import { raceLines } from "@/lib/motion/lineRace";
import { clearParticles, fireConfetti, fireSparks } from "@/lib/motion/particles";
import { passDown } from "@/lib/motion/passBall";
import { pour } from "@/lib/motion/pour";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { overtake } from "@/lib/motion/rankClimb";
import { finishRedraw, redrawIcon } from "@/lib/motion/redraw";
import { paintSvgs } from "@/lib/motion/still";
import { popTip } from "@/lib/motion/tipCount";

const wait = async (ms: number): Promise<void> => {
	await act(async () => {
		await jest.advanceTimersByTimeAsync(ms);
	});
};
const page = (html: string): HTMLElement => {
	document.body.innerHTML = html;
	return document.body;
};
const $ = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector) as HTMLElement;
const all = (selector: string): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(selector));
const movesOf = (el: Element) => moves.filter((m) => m.el === el);
/** jsdom has no PointerEvent. */
const press = (): boolean => window.dispatchEvent(new Event("pointerdown"));

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(() => {
	cleanup();
	clearParticles();
	jest.clearAllTimers();
});

describe("stat boxes and the data table", () => {
	const BOXES = '<div class="mo-kpis"><div id="box"><img alt="Goals" src="/goals.svg"><p>Goals</p><span class="mo-num"><span>63</span></span></div></div>';
	const TABLE = '<div class="mo-cascade"><table><tbody><tr id="row"><td><img alt="Goals" src="/goals.svg"></td><td>Goals</td><td>63</td></tr></tbody></table></div>';
	const BOX = { left: 27, top: 200, width: 160, height: 110 };
	const ROW = { left: 27, top: 300, width: 336, height: 44 };
	const show = (html: string): void => {
		page(html);
		if ($("#box")) boxes.set($("#box"), BOX);
		if ($("#row")) boxes.set($("#row"), ROW);
	};

	it.each([
		["to the table", true, BOXES, TABLE, BOX, ROW, "#row"],
		["back to the boxes", false, TABLE, BOXES, ROW, BOX, "#box"],
	] as const)("carries each stat %s, from its old place to its new one", async (_, toTable, before, after, from, to, landing) => {
		show(before);
		pour(toTable, () => show(after));
		await wait(20);
		const copy = $(".mo-pour");
		expect(copy.getAttribute("aria-hidden")).toBe("true");
		expect(Array.from(copy.querySelectorAll("span")).map((s) => s.textContent)).toEqual(["Goals", "63"]);
		const [first, last] = movesOf(copy)[0].keyframes;
		expect(first).toMatchObject({ left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
		expect(last).toMatchObject({ left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
		// The icon, the name and the number each move too, and the real one stays hidden until its copy lands.
		Array.from(copy.children).forEach((part) => expect(movesOf(part)).toHaveLength(1));
		const hidden = movesOf($(landing))[0];
		expect(hidden.ended).toBe(false);
		await wait(700);
		expect($(".mo-pour")).toBeNull();
		expect(hidden.ended).toBe(true);
	});

	it("lands at once when tapped", async () => {
		show(BOXES);
		pour(true, () => show(TABLE));
		await wait(20);
		expect($(".mo-pour")).not.toBeNull();
		press();
		expect($(".mo-pour")).toBeNull();
	});

	it.each([
		["reduced motion", { reduced: true }],
		["an older version", { released: false }],
	])("only switches with %s", async (_, how) => {
		Object.assign(device, how);
		show(BOXES);
		const change = jest.fn(() => show(TABLE));
		pour(true, change);
		await wait(50);
		expect(change).toHaveBeenCalledTimes(1);
		expect(moves).toHaveLength(0);
	});
});

describe("words on the charts", () => {
	it("calls the highest team your most, never your best", () => {
		expect(mostTag("Appearances")).toBe("Your most");
		expect(mostTag("Goals")).toBe("Your most");
		expect(mostTag("Yellow Cards")).toBe("Most");
	});

	it("puts each partner's value on the line to them", async () => {
		const partners = [
			{ name: "Oscar Pell", matches: 31, winRate: 71.4 },
			{ name: "Tom De La Harwick Marlow", matches: 24, winRate: 66 },
		];
		const values = () => screen.getAllByTestId("partnership-value").map((v) => v.textContent);
		const { unmount } = render(h(PartnershipPasses, { player: "Luke Bangs", partners, measure: "bestWinRate", playKey: "a" }));
		expect(values()).toEqual(["71%", "66%"]);
		const lines = Array.from(document.querySelectorAll("line"));
		screen.getAllByTestId("partnership-value").forEach((v, i) => {
			const [x, y] = v.getAttribute("transform")?.match(/-?[\d.]+/g)?.map(Number) ?? [];
			const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((a) => Number(lines[i].getAttribute(a)));
			expect((x - x1) * (y2 - y1)).toBeCloseTo((y - y1) * (x2 - x1), 3);
			expect((x - x1) / (x2 - x1)).toBeCloseTo(0.57, 2);
		});
		unmount();
		render(h(PartnershipPasses, { player: "Luke Bangs", partners, measure: "mostGames", playKey: "b" }));
		expect(values()).toEqual(["31", "24"]);
	});

	it("shortens only long surnames", () => {
		expect(surname("Oscar Pell")).toBe("Pell");
		expect(surname("Tom De La Harwick Marlow")).toBe("Marlow");
		expect(surname("Pell")).toBe("Pell");
	});

	it("keeps the real number in the page while its digits roll", async () => {
		render(h(Reveal, { playKey: "n", children: h(RollingNumber, { value: "1,984" }) }));
		await wait(20);
		expect($("[data-roll]").getAttribute("aria-hidden")).toBe("true");
		expect($(".mo-num > span").textContent).toBe("1,984");
		await wait(3000);
		expect($("[data-roll]")).toBeNull();
		expect($(".mo-num > span").style.opacity).toBe("");
	});
});

describe("a picture to share", () => {
	it("writes the paint onto each line, so none comes out as a black shape, then takes it off again", () => {
		page('<style>.chalk path{fill:none;stroke:#fff}</style><div id="pic"><svg class="chalk"><path id="a" d="M0 0"/><path id="b" style="opacity: 0.5" d="M0 0"/></svg></div>');
		const undo = paintSvgs($("#pic"));
		expect($("#a").style.getPropertyValue("fill")).toBe("none");
		expect($("#b").style.getPropertyValue("fill")).toBe("none");
		undo();
		expect($("#a").hasAttribute("style")).toBe(false);
		expect($("#b").getAttribute("style")).toBe("opacity: 0.5");
	});
});

describe("sparks and confetti", () => {
	it("clear up after themselves", async () => {
		fireSparks({ x: 10, y: 10 });
		fireConfetti({ x: 10, y: 10 });
		expect(all("[data-motion-particles]")).toHaveLength(1);
		await wait(4000);
		expect(all("[data-motion-particles]")).toHaveLength(0);
	});
	it("never start with reduced motion", () => {
		device.reduced = true;
		fireSparks({ x: 10, y: 10 });
		fireConfetti({ x: 10, y: 10 });
		expect(drawn.canvases).toBe(0);
	});
});

describe("the cockerel crowing", () => {
	it("crows, then goes on once", async () => {
		page('<img id="badge">');
		const home = jest.fn();
		crowThen($("#badge"), home);
		expect($("[data-testid='crest-crow']")).not.toBeNull();
		expect(home).not.toHaveBeenCalled();
		await wait(3000);
		expect(home).toHaveBeenCalledTimes(1);
		expect($("[data-testid='crest-crow']")).toBeNull();
	});
	it("goes straight on at a second tap", async () => {
		page('<img id="badge">');
		const home = jest.fn();
		crowThen($("#badge"), home);
		await wait(100);
		press();
		expect(home).toHaveBeenCalledTimes(1);
		await wait(3000);
		expect(home).toHaveBeenCalledTimes(1);
	});
	it("only goes on with reduced motion", () => {
		device.reduced = true;
		page('<img id="badge">');
		const home = jest.fn();
		crowThen($("#badge"), home);
		expect(home).toHaveBeenCalledTimes(1);
		expect($("[data-testid='crest-crow']")).toBeNull();
	});
});

describe("asking a question", () => {
	it("flies it to the box, then asks once", async () => {
		page('<input id="chatbot-input"><div><button id="q">Goals?</button><button>Other</button></div>');
		const ask = jest.fn();
		askFly($("#q"), "Goals?", ask);
		askFly($("#q"), "Goals?", ask);
		expect($(".mo-ask").textContent).toBe("Goals?");
		expect(ask).not.toHaveBeenCalled();
		await wait(800);
		expect(ask).toHaveBeenCalledTimes(1);
		expect($(".mo-ask")).toBeNull();
	});
	it("asks at once with reduced motion", () => {
		device.reduced = true;
		page('<input id="chatbot-input"><button id="q">Goals?</button>');
		const ask = jest.fn();
		askFly($("#q"), "Goals?", ask);
		expect(ask).toHaveBeenCalledTimes(1);
		expect(moves).toHaveLength(0);
	});
});

describe("things that fly to a new place", () => {
	it("filters land on their labels", async () => {
		page('<div id="panel"><button id="opt">3rd XI</button></div><span data-filter-chip="3rd XI">3rd XI</span>');
		boxes.set($("#opt"), { left: 0, top: 500, width: 100, height: 40 });
		flyChips($("#panel"));
		expect(all("[aria-hidden='true']")).toHaveLength(1);
		await wait(700);
		expect(all("[aria-hidden='true']")).toHaveLength(0);
	});

	it("a chosen name lands on the new page", async () => {
		page('<h1 id="name">Luke Bangs</h1>');
		rememberPress(50, 60);
		launchName("Luke Bangs");
		const landed = jest.fn();
		expect(landFlight("name", $("#name"), landed)).toBe(true);
		expect($("#name").style.visibility).toBe("hidden");
		await wait(700);
		expect(landed).toHaveBeenCalledTimes(1);
		expect($("#name").style.visibility).toBe("");
		expect($("[data-motion-flight]")).toBeNull();
	});

	it("a photo no page asks for goes away by itself", async () => {
		launchPhoto("Luke Bangs", "/luke.png");
		expect($("[data-motion-flight='photo']")).not.toBeNull();
		await wait(6500);
		expect($("[data-motion-flight]")).toBeNull();
	});

	it("none leave with reduced motion", () => {
		device.reduced = true;
		page('<div id="panel"><button>3rd XI</button></div><span data-filter-chip="3rd XI">3rd XI</span>');
		flyChips($("#panel"));
		launchName("Luke Bangs");
		launchPhoto("Luke Bangs", "/luke.png");
		expect(moves).toHaveLength(0);
		expect($("[data-motion-flight]")).toBeNull();
	});
});

describe("pop-ups", () => {
	const open = (): void => {
		page('<button id="row">Row</button><div id="dialog" role="dialog"><div>Hi</div></div>');
		rememberPress(5, 5, $("#row"));
	};
	it("grow out of the row that was tapped and go back into it", async () => {
		open();
		const grown = growFrom($("#dialog"));
		expect(grown?.from).toBe($("#row"));
		expect(moves.length).toBeGreaterThan(0);
		await wait(600);
		shrinkBack($("#dialog"), null, grown!);
		$("#dialog").remove();
		// The copy is only for show: nothing in it can be read out or found as a second dialog.
		expect(all("[role='dialog']")).toHaveLength(0);
		await wait(500);
		expect(document.body.children).toHaveLength(1);
		expect(movesOf($("#row"))).toHaveLength(1);
	});
	it("just open with reduced motion", () => {
		device.reduced = true;
		open();
		expect(growFrom($("#dialog"))).toBeNull();
		expect(moves).toHaveLength(0);
	});
	it("fold a drop-down's options away once it has closed", async () => {
		page('<button id="b"><span>1st XI</span></button><ul id="list" role="listbox" aria-labelledby="b"><li role="option">1st XI</li><li role="option" id="two">2nd XI</li></ul>');
		foldFlaps($("#two"));
		expect($("[data-flap-copy]")).toBeNull();
		$("#list").remove();
		await wait(40);
		expect($("[data-flap-copy]").children).toHaveLength(2);
		await wait(600);
		expect($("[data-flap-copy]")).toBeNull();
		expect(movesOf($("#b span"))).toHaveLength(1);
	});
});

describe("lists", () => {
	it("glide to the row, and a tap goes straight there", async () => {
		for (const tap of [false, true]) {
			page('<div class="overflow-y-auto"><p id="me">Luke Bangs</p></div>');
			const list = $(".overflow-y-auto");
			Object.defineProperties(list, { scrollHeight: { value: 5000 }, clientHeight: { value: 500 } });
			boxes.set(list, { left: 0, top: 0, width: 300, height: 500 });
			boxes.set($("#me"), { left: 0, top: 2000, width: 300, height: 20 });
			const arrived = jest.fn();
			glideTo($("#me"), arrived);
			await wait(100);
			expect(arrived).not.toHaveBeenCalled();
			if (tap) press();
			else await wait(1800);
			expect(arrived).toHaveBeenCalledTimes(1);
			expect(list.scrollTop).toBeGreaterThan(1000);
		}
	});
	it("arrive at once with reduced motion", () => {
		device.reduced = true;
		page('<div class="overflow-y-auto"><p id="me">Luke Bangs</p></div>');
		const arrived = jest.fn();
		glideTo($("#me"), arrived);
		expect(arrived).toHaveBeenCalledTimes(1);
	});
	it("pass the ball to every row, and stop when told", () => {
		page('<div><i id="ball"></i><p>1</p><p>2</p><p>3</p></div>');
		const stop = passDown($("#ball"), all("p"));
		all("p").forEach((row) => expect(movesOf(row)).toHaveLength(1));
		expect(movesOf($("#ball"))).toHaveLength(1);
		stop();
		expect(moves.every((m) => m.ended)).toBe(true);
	});
	it("drop a place for each row that is overtaken", async () => {
		page("<p>1</p><p>2</p><p>3</p><p>4</p>");
		const rows = all("p");
		overtake(rows, 1, 2);
		expect(movesOf(rows[0])).toHaveLength(0);
		[1, 2, 3].forEach((i) => expect(movesOf(rows[i])).toHaveLength(1));
		await wait(2000);
		expect(rows[1].style.position).toBe("");
	});
});

describe("charts", () => {
	const LINES = '<div id="chart"><svg><path class="recharts-line-curve" stroke="#0f0" d="M0 0L9 9"/></svg></div>';
	it("draw their lines, then leave them as they were", async () => {
		page(LINES);
		raceLines($("#chart"));
		await wait(300);
		const line = $("path");
		expect(line.style.strokeDasharray).not.toBe("");
		expect(all("circle")).toHaveLength(1);
		await wait(2500);
		expect(line.style.strokeDasharray).toBe("");
		expect(all("circle")).toHaveLength(0);
	});
	it("show their lines at once with reduced motion", async () => {
		device.reduced = true;
		page(LINES);
		raceLines($("#chart"));
		await wait(100);
		expect($("path").style.strokeDasharray).toBe("");
	});
	it("count in a copy laid over the real box", async () => {
		page('<div id="tip"><p>Goals: </p></div>');
		// React writes the number as its own piece of text.
		$("#tip p").append("63");
		popTip($("#tip"));
		expect($("#tip > p").textContent).toBe("Goals: 63");
		expect($("[data-tip-copy]").textContent).toBe("Goals: 0");
		await wait(600);
		expect($("[data-tip-copy]")).toBeNull();
	});
});

describe("small touches", () => {
	it("draw the tapped icon again, and finish it if the bar is replaced", () => {
		page('<nav><button data-testid="nav-stats"><svg><path d="M0 0"/></svg></button></nav>');
		redrawIcon($("button"));
		expect(moves).toHaveLength(2);
		finishRedraw($("nav"));
		expect(moves).toHaveLength(4);
	});

	it("tell a cut from a tap", () => {
		const cut = jest.fn();
		const Ticket = () => h("button", useCut(cut).handlers, "Ticket");
		render(h(Ticket));
		const ticket = screen.getByRole("button");
		const at = (type: string, clientX: number): void => {
			const e = new MouseEvent(type, { bubbles: true, clientX, clientY: 5, button: 0, buttons: 1 });
			Object.defineProperty(e, "pointerId", { value: 1 });
			fireEvent(ticket, e);
		};
		at("pointerdown", 0);
		at("pointermove", 20);
		at("pointerup", 20);
		expect(cut).not.toHaveBeenCalled();
		at("pointerdown", 0);
		at("pointermove", 30);
		at("pointermove", 90);
		expect(cut).toHaveBeenCalledTimes(1);
	});

	it("lean cards that are low on the page, and stand them up when it is left", async () => {
		page('<div data-depth id="card">Card</div>');
		Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 5000 });
		Object.defineProperty($("#card"), "offsetHeight", { value: 200 });
		boxes.set($("#card"), { left: 0, top: window.innerHeight * 0.95, width: 300, height: 200 });
		const stop = startDepth();
		await wait(20);
		expect($("#card").style.transform).toContain("rotateX(-");
		stop();
		expect($("#card").style.transform).toBe("");
	});

	it("move one stat again now and then, but not while a pop-up is open", async () => {
		page('<div data-mo="done"><b class="mo-num">63</b></div>');
		document.elementFromPoint = () => $(".mo-num");
		const stop = startEncores();
		await wait(7100);
		expect(movesOf($(".mo-num"))).toHaveLength(1);
		document.body.insertAdjacentHTML("beforeend", '<div aria-modal="true"></div>');
		await wait(30000);
		expect(moves).toHaveLength(1);
		stop();
	});
});

describe("an entrance", () => {
	it("starts when it is scrolled to, once", async () => {
		device.onScreen = false;
		render(h(Reveal, { playKey: "x", title: "r", children: "Hi" }));
		await wait(100);
		expect(screen.getByTitle("r").dataset.mo).toBe("armed");
		await act(async () => scrollIntoSight());
		expect(screen.getByTitle("r").dataset.mo).toBe("play");
		await wait(9000);
		expect(screen.getByTitle("r").dataset.mo).toBe("done");
	});
	it("does nothing on a device that has not taken the update", async () => {
		device.released = false;
		render(h(Reveal, { playKey: "y", title: "r", children: "Hi" }));
		await wait(100);
		expect(screen.getByTitle("r").dataset.mo ?? "done").toBe("done");
		expect(visited.size).toBe(0);
	});
});

describe("games left on the filter button", () => {
	const Filters = ({ player }: { player: string }) => {
		const games = useGamesLeft({ filters: {} as never, page: "player-stats", player, ready: true });
		return h("div", {}, h(GamesLeft, { games }), h("button", {}, showGamesLabel(games) ?? "Apply"));
	};
	const answer = (ok: boolean, games?: number) => Object.assign(globalThis, { fetch: jest.fn(async () => ({ ok, json: async () => ({ games }) })) });

	it("counts the games, in the box and on the button", async () => {
		answer(true, 61);
		render(h(Filters, { player: "Luke Bangs" }));
		await wait(300);
		expect(screen.getByTestId("games-left").textContent).toContain("games match");
		expect(screen.getByRole("button").textContent).toBe("Show 61 games");
	});
	it("keeps the usual words when there is no answer", async () => {
		answer(false);
		render(h(Filters, { player: "Oscar Pell" }));
		await wait(300);
		expect(screen.queryByTestId("games-left")).toBeNull();
		expect(screen.getByRole("button").textContent).toBe("Apply");
	});
	it("says one game properly", () => {
		expect(showGamesLabel(1)).toBe("Show 1 game");
		expect(showGamesLabel(1200)).toBe("Show 1,200 games");
	});
});

it("every file in lib/motion is used by a test", () => {
	const tests = fs.readdirSync(__dirname).map((f) => fs.readFileSync(path.join(__dirname, f), "utf8")).join("\n");
	// Outlines of the crest: nothing to test but the drawing, which several tests above draw.
	const data = ["crestPaths"];
	const files = fs.readdirSync(path.join(process.cwd(), "lib/motion")).map((f) => f.replace(/\.tsx?$/, ""));
	expect(files.filter((f) => !data.includes(f) && !tests.includes(`"@/lib/motion/${f}"`))).toEqual([]);
});

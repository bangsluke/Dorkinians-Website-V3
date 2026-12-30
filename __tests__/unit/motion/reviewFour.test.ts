/** @jest-environment jsdom */
import { device, resetDevice } from "../../mocks/motionDom";
import fs from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));

import { AskNext, ChatThread, TopicPicker } from "@/components/motion/scenes/ask";
import { headlineFigures } from "@/lib/stats/headlineFigures";
import { FacePicker, LinkTiles, Versus, WelcomeBack } from "@/components/motion/scenes/choose";
import { backOfCard, MonthCards, PointsBar } from "@/components/motion/scenes/week";
import { badgeStanding } from "@/components/stats/PlayerBadgeMilestoneGrid";
import PodiumViews, { barFor, linesFor, rowsToShow, shortDay } from "@/components/totw/PodiumViews";
import { askTopics, nextQuestions, notAsked, sameQuestion } from "@/config-and-release/askTopics";
import { usefulLinks } from "@/config-and-release/config";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { finalScore, statWinner } from "@/lib/stats/compareScore";
import { useNavigationStore, type PlayerData } from "@/lib/stores/navigation";
import { answerHeadline } from "@/lib/utils/answerHeadline";
import { pointsBySource } from "@/lib/utils/fantasyPoints";
import { findPlayers } from "@/lib/utils/findPlayers";

const P = ["Luke Bangs", "Oscar Pell", "Dan Harwick", "Tom Ellery", "Ben Marlow", "Sam Rudge", "Joe Tansley", "Max Corden", "Will Astley", "Rob Finch", "Ed Lowe", "Al Frost"];
const players = P.map((playerName, i) => ({ playerName, mostPlayedForTeam: `${(i % 8) + 1}s` }));
const none = (): void => {};
const settle = (ms: number): Promise<void> =>
	act(async () => {
		await jest.advanceTimersByTimeAsync(ms);
	});
const press = (name: string | RegExp): boolean => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(cleanup);

describe("finding a player", () => {
	const names = (typed: string, list = players): string[] => findPlayers(list, typed).map((p) => p.playerName);
	it("starts from one letter, first names before surnames before the middle of a name", () => {
		expect(names("l")).toEqual(["Luke Bangs", "Ed Lowe", "Al Frost", "Ben Marlow", "Joe Tansley", "Oscar Pell", "Tom Ellery", "Will Astley"]);
	});
	it("does not mind capitals, accents or apostrophes", () => {
		const odd = [{ playerName: "Séan O'Dell" }] as typeof players;
		expect(names("sean", odd)).toHaveLength(1);
		expect(names("ODELL", odd)).toHaveLength(1);
	});
	it("finds nobody for nothing", () => expect(names("  ")).toEqual([]));
});

describe("home: faces from the first letter", () => {
	const show = (onPick = jest.fn(), recent = [P[0], P[1]], loading = false): jest.Mock => {
		render(h(FacePicker, { recent, players, loading, onPick }));
		return onPick;
	};
	it("shows recent players until something is typed", () => {
		const onPick = show();
		expect(screen.getAllByTestId("player-selection-option")).toHaveLength(2);
		press("Oscar Pell");
		expect(onPick).toHaveBeenCalledWith("Oscar Pell", "recent");
	});
	it("narrows as you type, and Enter takes the first", () => {
		const onPick = show();
		const box = screen.getByTestId("player-selection-input");
		fireEvent.change(box, { target: { value: "l" } });
		expect(screen.getAllByTestId("player-selection-option")).toHaveLength(6);
		expect(screen.getByRole("status").textContent).toBe("6 of 8 names. Keep typing.");
		fireEvent.change(box, { target: { value: "ruds" } });
		expect(screen.getByRole("status").textContent).toBe("Nobody by that name.");
		fireEvent.change(box, { target: { value: "rud" } });
		fireEvent.keyDown(box, { key: "Enter" });
		expect(onPick).toHaveBeenCalledWith("Sam Rudge", "picker");
	});
	it("says so while the names are on their way, rather than that there is nobody", () => {
		show(jest.fn(), [], true);
		expect(screen.getByRole("status").textContent).toBe("One letter is enough to start.");
		fireEvent.change(screen.getByTestId("player-selection-input"), { target: { value: "a" } });
		expect(screen.getByRole("status").textContent).toBe("Getting the names...");
	});
	it("never puts a button inside a button", () => {
		show();
		expect(document.querySelector("button button")).toBeNull();
	});
});

const SEASONED = { appearances: 168, allGoalsScored: 63, assists: 41, mom: 14, cleanSheets: 39, gamesPercentWon: 55.6, minutes: 12240, fantasyPoints: 1206, numberSeasonsPlayedFor: 9 } as PlayerData;

describe("home: welcome back", () => {
	it("shows nought, not a gap, for a figure that is missing", () => {
		expect(headlineFigures({} as PlayerData).map((f) => f.value)).toEqual(Array(9).fill(0));
	});
	it("has the figures, most important first, and three ways on", () => {
		device.reduced = true;
		const [onStats, onAsk, onChange] = [jest.fn(), jest.fn(), jest.fn()];
		render(h(WelcomeBack, { name: P[0], figures: headlineFigures(SEASONED), onStats, onAsk, onChange }));
		expect(Array.from(document.querySelectorAll("dl > div")).map((d) => d.textContent)).toEqual(["Games168", "Goals63", "Assists41", "Man of the Match14", "Clean sheets39", "Games won56%", "Minutes12,240", "Fantasy points1,206", "Seasons9"]);
		press("See my stats");
		press("Ask a question");
		press("Not Luke? Change player");
		for (const f of [onStats, onAsk, onChange]) expect(f).toHaveBeenCalledTimes(1);
	});
	it("keeps the space for figures that have not arrived", () => {
		render(h(WelcomeBack, { name: P[0], figures: null, onStats: none, onAsk: none, onChange: none }));
		expect(document.querySelectorAll("dd .chalk")).toHaveLength(9);
	});
});

describe("player comparison: who wins what", () => {
	const d = (x: object): PlayerData => x as PlayerData;
	it("goes by which way is better", () => {
		expect(statWinner("G", true, d({ openPlayGoalsScored: 4 }), d({ openPlayGoalsScored: 2 }))).toBe("first");
		expect(statWinner("Y", false, d({ yellowCards: 4 }), d({ yellowCards: 2 }))).toBe("second");
		expect(statWinner("G", true, d({ openPlayGoalsScored: 2 }), d({ openPlayGoalsScored: 2 }))).toBe("level");
	});
	it("does not say someone who has never scored is the quickest to a goal", () => {
		expect(statWinner("MperG", false, d({ minutesPerGoal: 0 }), d({ minutesPerGoal: 200 }))).toBe("second");
	});
	it("goes by how high the team is for the two about teams", () => {
		expect(statWinner("MostPlayedForTeam", true, d({ mostPlayedForTeam: "1st XI" }), d({ mostPlayedForTeam: "3rd XI" }))).toBe("first");
	});
	it("counts a level stat for no one", () => expect(finalScore(["first", "second", "level", "first"])).toEqual({ first: 2, second: 1, level: 1 }));
});

describe("player comparison: two sides", () => {
	const show = (second: string | null, more: object = {}): jest.Mock => {
		const onSecond = jest.fn();
		render(h(Versus, { first: P[0], second, players, loading: false, score: second ? { first: 14, second: 9, level: 1 } : null, onFirst: none, onSecond, ...more }));
		return onSecond;
	};
	it("starts open with an empty side, and finds a name from any part of it", () => {
		const onSecond = show(null);
		fireEvent.change(screen.getByTestId("versus-search"), { target: { value: "wick" } });
		press(/Dan Harwick/);
		expect(onSecond).toHaveBeenCalledWith("Dan Harwick");
	});
	it("never offers you as your own opponent", () => {
		show(null);
		fireEvent.change(screen.getByTestId("versus-search"), { target: { value: "bangs" } });
		expect(screen.queryAllByTestId("versus-option")).toHaveLength(0);
		expect(screen.getByText("Nobody by that name.")).toBeTruthy();
	});
	it("offers recent players before anything is typed, but not you", () => {
		show(null, { recent: [P[0], P[3], "Someone gone"] });
		expect(screen.getAllByTestId("versus-option").map((o) => o.querySelector("b")?.textContent)).toEqual(["Tom Ellery"]);
	});
	it("puts the final score between them, and lets the opponent be changed or taken out", () => {
		const onSecond = show(P[2]);
		expect(screen.getByLabelText("Luke Bangs 14, Dan Harwick 9")).toBeTruthy();
		expect(screen.queryByTestId("versus-list")).toBeNull();
		fireEvent.click(screen.getByTestId("versus-second"));
		press("Take Dan out");
		expect(onSecond).toHaveBeenCalledWith(null);
	});
	it("has no buttons inside buttons", () => {
		show(P[2]);
		expect(document.querySelector("button button")).toBeNull();
	});
	it("keeps the share button last", () => {
		const page = fs.readFileSync(path.join(process.cwd(), "components/stats/Comparison.tsx"), "utf8");
		const now = page.slice(page.indexOf("if (matchday)"));
		expect(now.indexOf("{shareButton}")).toBeGreaterThan(now.indexOf('view === "Radar" ? radar : everyStat'));
	});
});

describe("players of the month: where the points came from", () => {
	const game = { min: 90, class: "MID", mom: false, goals: 0, assists: 0, conceded: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, saves: 0, ownGoals: 0, penaltiesScored: 0, penaltiesMissed: 0, penaltiesConceded: 0, penaltiesSaved: 0 };
	const games = [{ ...game, goals: 2 }, { ...game, goals: 1, yellowCards: 1 }];
	it("adds each thing up over the games, minutes as games and losses last", () => {
		const lines = pointsBySource(games);
		expect(lines[0].stat).toMatch(/Goals/);
		expect(lines[0].count).toBe(3);
		expect(lines.find((l) => l.stat === "Minutes played")).toMatchObject({ count: 2, points: 4 });
		expect(lines[lines.length - 1].points).toBeLessThan(0);
	});
	it("always comes to the score on the podium", () => {
		const own = pointsBySource(games).reduce((n, l) => n + l.points, 0);
		expect(linesFor(games, own).some((l) => l.stat === "Other")).toBe(false);
		expect(linesFor(games, own + 3).reduce((n, l) => n + l.points, 0)).toBe(own + 3);
	});
	it("shows down to tenth, then you with the players either side", () => {
		const all = Array.from({ length: 40 }, (_, i) => ({ rank: i + 1, playerName: `P${i + 1}`, score: 90 - i }));
		const ranks = (me: string | null, everyone = false): (number | null)[] => rowsToShow(all, 3, me, everyone).map((r) => r?.rank ?? null);
		expect(ranks(null)).toEqual([4, 5, 6, 7, 8, 9, 10]);
		expect(ranks("P20")).toEqual([4, 5, 6, 7, 8, 9, 10, null, 19, 20, 21]);
		expect(ranks("P11")).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
		expect(ranks("P40").slice(-3)).toEqual([null, 39, 40]);
		expect(ranks(null, true)).toHaveLength(37);
	});
	it.each([["2026-12-05", "5 Dec"], ["05/12/2026", "5 Dec"], ["soon", "soon"]])("writes %s as %s", (from, to) => expect(shortDay(from)).toBe(to));
	it("turns a card over when it is tapped", () => {
		const onTurn = jest.fn();
		const top = P.slice(0, 3).map((playerName, i) => ({ playerName, score: 46 - i }));
		const view = render(h(MonthCards, { top, turned: null, onTurn, back: "The back" }));
		expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["46pointsLuke Bangs1st place", "45pointsOscar Pell2nd place", "44pointsDan Harwick3rd place"]);
		fireEvent.click(screen.getByTestId("pom-card-3"));
		expect(onTurn).toHaveBeenCalledWith(2);
		view.rerender(h(MonthCards, { top, turned: 2, onTurn, back: "The back" }));
		expect(screen.getByRole("button", { name: "The back" })).toBe(screen.getByTestId("pom-card-3"));
		expect(document.querySelector("button button")).toBeNull();
	});
	it("fits the back of a card into six squares that still add up", () => {
		const lines = [9, 8, 7, 4, 3, 2, -1].map((points, i) => ({ stat: `S${i}`, count: 1, points }));
		expect(backOfCard(lines.slice(0, 6))).toHaveLength(6);
		expect(backOfCard(lines)).toHaveLength(6);
		expect(backOfCard(lines)[5]).toEqual({ label: "The rest", points: 1 });
		expect(backOfCard([{ stat: "Man of the Match", count: 1, points: 3 }])[0].label).toBe("MoM");
	});
	it("draws the whole score as one bar, and shows the sum of whichever colour is tapped", () => {
		render(h(PointsBar, { playKey: "x", lines: [{ stat: "Goals scored", count: 3, points: 12, working: "3 × 4 points" }, { stat: "Yellow Cards", count: 1, points: -1, working: "1 × -1 point" }] }));
		const parts = screen.getAllByRole("button");
		expect(parts.map((b) => b.style.flexGrow)).toEqual(["12", "1"]);
		expect(screen.getByTestId("points-sum").textContent).toBe("Goals scored3 × 4 points12");
		press("Yellow Cards, -1 point");
		expect(screen.getByTestId("points-sum").textContent).toBe("Yellow Cards1 × -1 point-1");
		expect(parts[1].getAttribute("aria-pressed")).toBe("true");
		expect(screen.getByTestId("points-total").querySelector("b")?.textContent).toBe("11");
	});
	it("measures every bar against the winner", () => {
		expect([barFor(46, 46), barFor(23, 46), barFor(0, 46), barFor(-2, 46), barFor(null, 46), barFor(5, 0), barFor(5, null)]).toEqual([100, 50, 0, 0, 0, 0, 0]);
	});
});

describe("players of the month: month, season and past", () => {
	const asked: string[] = [];
	const months: Record<string, string[]> = { "2026/27": ["September", "October"], "2025/26": ["March", "April"], "2024/25": ["May"] };
	beforeEach(() => {
		asked.length = 0;
		device.reduced = true;
		useNavigationStore.getState().clearPageCache();
		useNavigationStore.setState({ selectedPlayer: P[4] });
		global.fetch = jest.fn(async (url: string) => {
			asked.push(url);
			const u = new URL(url, "http://x");
			const last = u.pathname.split("/").pop();
			const json = last === "seasons" ? { seasons: Object.keys(months) } : last === "months" ? { months: months[u.searchParams.get("season") ?? ""] } : last === "player-stats" ? { matchDetails: u.searchParams.get("playerName") === P[5] ? [] : [{ class: "MID", min: 90, goals: 2, result: "W", matchSummary: "2-0", opposition: "Oxted", date: "2026-10-05" }] } : { rankings: P.slice(0, 6).map((playerName, i) => ({ rank: i + 1, playerName, score: 50 - i })) };
			return { ok: true, status: 200, json: async () => json };
		}) as unknown as typeof fetch;
	});
	const heading = (): string | null => screen.getByTestId("players-of-month-month-heading").textContent;
	it("starts at the latest month, and steps back into the season before", async () => {
		render(h(PodiumViews));
		await settle(500);
		expect(heading()).toBe("October 2026/27");
		expect(screen.getByTestId("pom-breakdown").textContent).toContain("Points BreakdownLuke Bangs, October 2026/27");
		expect((screen.getByRole("button", { name: "Later month" }) as HTMLButtonElement).disabled).toBe(true);
		for (const wanted of ["September 2026/27", "April 2025/26", "March 2025/26"]) {
			press("Earlier month");
			await settle(500);
			expect(heading()).toBe(wanted);
		}
		press("Later month");
		await settle(500);
		press("Later month");
		await settle(500);
		expect(heading()).toBe("September 2026/27");
	});
	it("shows the season so far, and the winner of the ones before it", async () => {
		render(h(PodiumViews));
		await settle(500);
		press("Season");
		await settle(500);
		expect(screen.getByText("2026/27 so far")).toBeTruthy();
		press("Past");
		await settle(500);
		expect(screen.getByTestId("players-of-month-season-heading").textContent).toBe("2025/26");
		expect(screen.getByTestId("pom-champion").textContent).toContain("Luke Bangs");
		expect(screen.queryByText(/ came \d/)).toBeNull();
		expect(screen.getByTestId("pom-breakdown").textContent).toContain("Luke Bangs, 2025/26");
		press("What is everything worth?");
		expect(screen.getByRole("columnheader", { name: "MID" })).toBeTruthy();
		press("Earlier season");
		await settle(500);
		expect(screen.getByTestId("players-of-month-season-heading").textContent).toBe("2024/25");
		expect((screen.getByRole("button", { name: "Earlier season" }) as HTMLButtonElement).disabled).toBe(true);
	});
	it("turns one card at a time, shows its points once asked for, and starts again with a new month", async () => {
		render(h(PodiumViews));
		await settle(500);
		const card = (n: number): HTMLElement => screen.getByTestId(`pom-card-${n}`);
		const askedFor = (name: string): number => asked.filter((u) => u.includes("player-stats") && u.includes(name)).length;
		fireEvent.click(card(2));
		await settle(500);
		expect(card(2).querySelector(".pk-card-back")?.textContent).toBe("10Goals2Minutes37Other");
		expect(screen.getByTestId("pom-breakdown").textContent).toContain("Oscar Pell, October 2026/27");
		expect(askedFor("Oscar")).toBe(1);
		fireEvent.click(card(3));
		await settle(500);
		expect([1, 2, 3].map((n) => card(n).getAttribute("aria-pressed"))).toEqual(["false", "false", "true"]);
		press("Earlier month");
		await settle(500);
		expect([1, 2, 3].map((n) => card(n).getAttribute("aria-pressed"))).toEqual(["false", "false", "false"]);
		expect(screen.getByTestId("pom-breakdown").textContent).toContain("Luke Bangs, September 2026/27");
		// Nobody was looked up in a month they were only passing through.
		expect(asked.filter((u) => u.includes("player-stats") && u.includes("September") && u.includes("Dan"))).toHaveLength(0);
	});
	it("puts a bar behind everyone who is not on a card", async () => {
		render(h(PodiumViews));
		await settle(500);
		const rows = within(screen.getByTestId("pom-ranks")).getAllByRole("button");
		expect(rows.map((r) => r.querySelector("i")?.style.width)).toEqual(["94%", "92%", "90%"]);
		expect(screen.getByText("Each bar is measured against the winner's 50")).toBeTruthy();
		fireEvent.click(rows[2]);
		await settle(500);
		expect(screen.getByText("No breakdown for this one yet.")).toBeTruthy();
	});
	it("says so when nothing can be loaded, rather than loading for ever", async () => {
		global.fetch = jest.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })) as unknown as typeof fetch;
		render(h(PodiumViews));
		await settle(20000);
		expect(screen.queryByTestId("loading-skeleton")).toBeNull();
		expect(screen.getByText(/could not be loaded/)).toBeTruthy();
	});
});

describe("useful links", () => {
	it("draws every link, with only the club website big", () => {
		const onOpen = jest.fn();
		render(h(LinkTiles, { links: usefulLinks.map((l) => ({ ...l, id: String(l.id) })), onOpen, ball: (_id, inside) => inside }));
		const tiles = Array.from(document.querySelectorAll("a"));
		expect(tiles).toHaveLength(usefulLinks.length);
		expect(tiles.filter((t) => t.dataset.size === "big").map((t) => t.textContent)).toEqual([expect.stringContaining("Club website")]);
		expect(new Set(tiles.map((t) => t.querySelector("path")?.getAttribute("d"))).size).toBe(tiles.length);
		fireEvent.click(tiles[3]);
		expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: usefulLinks[3].id }));
	});
});

describe("questions", () => {
	const all = askTopics.flatMap((t) => t.questions);
	it("never lists the same one twice", () => expect(new Set(all).size).toBe(all.length));
	it("leads on to two others, and never back to one already asked", () => {
		for (const q of [...all, "How many goals did I score for the 3s?", "Tell me something"]) {
			const before = all.slice(0, 5);
			const next = nextQuestions(q, before);
			expect(next).toHaveLength(2);
			for (const n of next) expect([...before, q]).not.toContain(n);
		}
	});
	it("stays on the subject first, however the question was written", () => {
		expect(askTopics[0].questions).toContain(nextQuestions("how many hat-tricks do I have?")[0]);
		expect(askTopics[1].questions).toContain(nextQuestions("Who have I played the most games with?")[0]);
	});
	it("knows the same question however it was typed", () => {
		expect(sameQuestion("What's the highest score I have had in a week?", "whats the highest score i have had in a week")).toBe(true)
		expect(sameQuestion("How many goals have I scored?", "How many goals did I score?")).toBe(false);
		expect(sameQuestion("How many leagues have I won?", " how many leagues have I won ")).toBe(true);
		expect(notAsked(all, ["how many LEAGUES have i won"])).toHaveLength(all.length - 1);
	});
	it("leaves a question out of the topics once it has been asked or is offered next", () => {
		const { container } = render(h(TopicPicker, { onAsk: jest.fn(), hide: [askTopics[0].questions[0].toLowerCase().replace("?", ""), ...askTopics[1].questions] }));
		const listed = (): (string | null)[] => screen.getAllByTestId(/chatbot-example-question/).map((b) => b.textContent);
		expect(listed()).toEqual(askTopics[0].questions.slice(1));
		expect(screen.queryByRole("button", { name: askTopics[1].topic })).toBeNull();
		cleanup();
		expect(render(h(TopicPicker, { onAsk: jest.fn(), hide: all })).container.textContent).toBe("");
		expect(container).toBeTruthy();
	});
	it("changes the questions with the topic", () => {
		const onAsk = jest.fn();
		render(h(TopicPicker, { onAsk }));
		press("Runs");
		expect(screen.getByRole("button", { name: "Runs" }).getAttribute("aria-pressed")).toBe("true");
		fireEvent.click(screen.getByTestId("chatbot-example-question-1"));
		expect(onAsk.mock.calls[0][0]).toBe("What is my longest goal scoring streak?");
	});
	it("only shows a large answer the sentence agrees with", () => {
		expect(answerHeadline({ answer: "You have scored 1,204 goals.", answerValue: 1204 } as never)).toBe("1,204");
		expect(answerHeadline({ answer: "You have scored in 2024.", answerValue: 4 } as never)).toBeNull();
		expect(answerHeadline({ answer: "That is 4.5 a game.", answerValue: 4 } as never)).toBeNull();
		expect(answerHeadline({ answer: "You scored 4.", answerValue: 4 } as never)).toBe("4");
		expect(answerHeadline({ answer: "Which team do you mean?", answerValue: "Clarification needed" } as never)).toBeNull();
	});
	it("keeps the newest answer as the one with its chart, and brings new questions into view", () => {
		const scrolled = jest.fn();
		Element.prototype.scrollIntoView = scrolled;
		const turns = [1, 2].map((id) => ({ id, question: `Q${id}`, answer: `A${id}`, extra: h("i", null, `chart ${id}`) }));
		const { rerender } = render(h(ChatThread, { turns, waiting: null, asked: 0 }));
		expect(scrolled).not.toHaveBeenCalled();
		expect(screen.getAllByTestId("chatbot-answer").map((a) => a.textContent)).toEqual(["A2"]);
		expect(screen.queryByText("chart 1")).toBeNull();
		rerender(h(ChatThread, { turns, waiting: { question: "Q3", note: "Thinking" }, asked: 1 }));
		expect(scrolled).toHaveBeenCalledTimes(1);
		expect(screen.queryByTestId("chatbot-answer")).toBeNull();
		expect(screen.getByTestId("cockerel-loader").textContent).toBe("Thinking");
	});
	it("offers what to ask next", () => {
		const onAsk = jest.fn();
		render(h(AskNext, { questions: ["What are my full stats?"], onAsk }));
		press("What are my full stats?");
		expect(onAsk).toHaveBeenCalledTimes(1);
	});
});

describe("badges: a line each", () => {
	it("says where each one stands in a few words", () => {
		expect(badgeStanding("gold", { nextTier: "diamond", remaining: 7760 }, "minutes_machine")).toBe("Gold, 7,760 to diamond");
		expect(badgeStanding(undefined, { nextTier: "bronze", remaining: 5 }, "x")).toBe("5 to bronze");
		expect(badgeStanding("diamond", undefined, "x")).toBe("Diamond, the top there is");
		expect(badgeStanding(undefined, undefined, "x")).toBe("Not started");
	});
});

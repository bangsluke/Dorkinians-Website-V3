/** @jest-environment jsdom */
import { device, drawn, moves, resetDevice, scrollIntoSight } from "../../mocks/motionDom";
import fs from "node:fs";
import path from "node:path";
import { createElement as h, createRef, useRef, type ComponentType, type ReactElement } from "react";
import { act, cleanup, render } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));
jest.mock("@/lib/hooks/useAppRouter", () => ({ useAppRouter: () => ({ push: () => {} }) }));
jest.mock("@/lib/utils/playerStatsBootstrapCache", () => ({ fetchPlayerStatsBootstrap: async () => ({ playerData: { appearances: 12, assists: 4 } }) }));
jest.mock("next/navigation", () => ({ usePathname: () => "/" }));

import BadgeUnlock from "@/components/motion/BadgeUnlock";
import BadgeFlip from "@/components/motion/BadgeFlip";
import Ball, { BallShape } from "@/components/motion/Ball";
import BallSwitch from "@/components/motion/BallSwitch";
import Carved from "@/components/motion/Carved";
import CockerelLoader, { CockerelMark } from "@/components/motion/Cockerel";
import CrestForgeOpener from "@/components/motion/CrestForgeOpener";
import DistanceDrive, { CarShape } from "@/components/motion/DistanceDrive";
import FitHeight from "@/components/motion/FitHeight";
import FormBoxes from "@/components/motion/FormBoxes";
import GoalsTug from "@/components/motion/GoalsTug";
import GoldTicket from "@/components/motion/GoldTicket";
import HomeAwayDial from "@/components/motion/HomeAwayDial";
import LastFinish, { NoTableYet } from "@/components/motion/LastFinish";
import LineRace from "@/components/motion/LineRace";
import MilestoneRoads from "@/components/motion/MilestoneRoads";
import MotionRoot from "@/components/motion/MotionRoot";
import MotionSettingsCard from "@/components/motion/MotionSettingsCard";
import PartnershipPasses from "@/components/motion/PartnershipPasses";
import PhotoSketch from "@/components/motion/PhotoSketch";
import PlayerFigure from "@/components/motion/PlayerFigure";
import PointsFly from "@/components/motion/PointsFly";
import PullToRefresh from "@/components/motion/PullToRefresh";
import PushBar from "@/components/motion/PushBar";
import RadarShape from "@/components/motion/RadarShape";
import ResultsRing from "@/components/motion/ResultsRing";
import Reveal from "@/components/motion/Reveal";
import Ripple from "@/components/motion/Ripple";
import RollingNumber from "@/components/motion/RollingNumber";
import SankeyStream from "@/components/motion/SankeyStream";
import SeasonPeek from "@/components/motion/SeasonPeek";
import SeasonShelf from "@/components/motion/SeasonShelf";
import SeasonStrips from "@/components/motion/SeasonStrips";
import SharePlane from "@/components/motion/SharePlane";
import ShrinkAway from "@/components/motion/ShrinkAway";
import SignalBall from "@/components/motion/SignalBall";
import SinceLastVisit from "@/components/motion/SinceLastVisit";
import SpringBar from "@/components/motion/SpringBar";
import StatMark from "@/components/motion/StatMark";
import StatTable from "@/components/motion/StatTable";
import StatTiles from "@/components/motion/StatTiles";
import StreakFlame from "@/components/motion/Streaks";
import SubBoard from "@/components/motion/SubBoard";
import TitleCards from "@/components/motion/TitleCards";
import TopFive from "@/components/motion/TopFive";
import TopPlayersShuffle from "@/components/motion/TopPlayersShuffle";
import TopRing from "@/components/motion/TopRing";
import Unfold from "@/components/motion/Unfold";
import VarScreen from "@/components/motion/VarScreen";
import WrappedOpening from "@/components/motion/WrappedOpening";
import * as ask from "@/components/motion/scenes/ask";
import * as choose from "@/components/motion/scenes/choose";
import * as club from "@/components/motion/scenes/club";
import * as clubinfo from "@/components/motion/scenes/clubinfo";
import * as home from "@/components/motion/scenes/home";
import * as honours from "@/components/motion/scenes/honours";
import * as league from "@/components/motion/scenes/league";
import * as match from "@/components/motion/scenes/match";
import * as panels from "@/components/motion/scenes/panels";
import * as penalty from "@/components/motion/scenes/penalty";
import * as picks from "@/components/motion/scenes/picks";
import * as player from "@/components/motion/scenes/player";
import * as shared from "@/components/motion/scenes/shared";
import * as week from "@/components/motion/scenes/week";
import { __resetMotionLevelForTests, setMotionLevel } from "@/lib/motion/preference";

const none = (): void => {};
const N = ["Luke Bangs", "Oscar Pell", "Dan Harwick", "Tom Ellery", "Sam Rudge"];
/** Any component, with whatever it needs. The table below is only checked by running it. */
const el = (type: unknown, props: Record<string, unknown> = {}, ...children: ReactElement[]): ReactElement => h(type as ComponentType<Record<string, unknown>>, props, ...children);
const p = (text: string): ReactElement => h("p", { key: text }, text);
const inside = (child: ReactElement): ReactElement => h(Reveal, { playKey: "test", children: child });
const split = (label: string, games: number, wins: number) => ({ label, games, wins, color: "#1c8841" });
const games = ["W", "D", "L", "W", "W"].map((result, i) => ({ fixtureId: `f${i}`, opposition: `Opponent ${i}`, result, dorkiniansGoals: 3, conceded: 1, compType: "League" }));
const five = N.map((playerName, i) => ({ rank: i + 1, playerName, appearances: 50 - i, goals: 9 - i, assists: 1, minutes: 900, mom: 1 }));

const PointsScene = (): ReactElement => {
	const pitch = useRef<HTMLDivElement>(null);
	const total = useRef<HTMLElement>(null);
	// eslint-disable-next-line react-hooks/refs -- handed on as refs, not read here
	return h("div", { "data-points-shell": true }, h("b", { ref: total, "data-value": 40 }, 40), inside(h("div", { ref: pitch }, [12, 28].map((n) => h("i", { key: n, "data-testid": "totw-player", "data-points": n }, n)), el(PointsFly, { pitch, total, teamKey: "week 1" }))));
};

/** Every animated component on the site. A new one has to be added here, or the first test below fails. */
const ANIMATIONS: Record<string, () => ReactElement> = {
	BadgeFlip: () => el(BadgeFlip, { badge: { from: document.body.getBoundingClientRect(), tier: "gold", progress: 0.6, details: p("Goals: gold") }, onClose: none }),
	BadgeUnlock: () => el(BadgeUnlock, { playerName: N[0], earned: [{ badgeKey: "goals", badgeName: "Goals", description: "10 goals", tier: "gold" }] }),
	Ball: () => el(Ball),
	BallShape: () => h("svg", {}, el(BallShape)),
	BallSwitch: () => el(BallSwitch, { checked: true, onChange: none, label: "Animations" }),
	Carved: () => el(Carved, { playKey: "a", place: 1 }, p("Most goals 31")),
	CockerelMark: () => el(CockerelMark),
	CockerelLoader: () => el(CockerelLoader, { message: "Loading" }),
	CrestForgeOpener: () => el(CrestForgeOpener, { onDone: none }),
	CarShape: () => h("svg", {}, el(CarShape)),
	DistanceDrive: () => el(DistanceDrive, { distance: 1240, awayGames: 40, mapImage: "/map.png", mapAlt: "Map", comparisonText: "To Rome", map: "uk", playKey: "a" }),
	FitHeight: () => el(FitHeight, {}, p("Fits")),
	FormBoxes: () => el(FormBoxes, { playKey: "a", open: true, boxes: ["W", "L", null].map((result) => result && { result, opposition: "Oxted", homeOrAway: "Home", compType: "League", goalsScored: 3, goalsConceded: 1, colour: "bg-green-500" }), boxProps: () => ({ ref: none }) }),
	GoalsTug: () => el(GoalsTug, { scored: 30, conceded: 12, perGameFor: "2.1", perGameAgainst: "0.9", playKey: "a" }),
	GoldTicket: () => el(GoldTicket, { href: "/wrapped", label: "2026", name: "Open 2026 Wrapped" }),
	HomeAwayDial: () => inside(el(HomeAwayDial, { home: 60, away: 45 })),
	LastFinish: () => el(LastFinish, { rows: [1, 2, 3].map((position) => ({ position, team: `Team ${position}`, points: 40 - position })), us: 2, last: "2025/26", playKey: "a" }),
	NoTableYet: () => el(NoTableYet, { season: "2026/27" }, p("Tables")),
	LineRace: () => inside(el(LineRace, {}, p("Lines"))),
	MilestoneRoads: () => el(MilestoneRoads, { entries: [{ playerName: N[0], milestone: 100, statType: "Apps", currentValue: 92 }] }),
	StatMark: () => el(StatMark, { stat: "Assists", size: 20 }),
	MotionRoot: () => el(MotionRoot),
	MotionSettingsCard: () => el(MotionSettingsCard),
	PartnershipPasses: () => el(PartnershipPasses, { player: N[0], partners: N.slice(1).map((name, i) => ({ name, matches: 20 - i, winRate: 70 - i })), measure: "bestWinRate", playKey: "a" }),
	PhotoSketch: () => el(PhotoSketch),
	PlayerFigure: () => el(PlayerFigure, { name: N[0], crest: true }),
	PointsFly: () => el(PointsScene),
	PullToRefresh: () => el(PullToRefresh, { hostRef: createRef(), onRefresh: async () => {} }),
	PushBar: () => inside(el(PushBar, { share: 0.7, first: "14", second: "6", winner: "first" })),
	RadarShape: () => inside(h("svg", {}, el(RadarShape, { points: [{ x: 1, y: 2, cx: 5, cy: 5 }, { x: 8, y: 2, cx: 5, cy: 5 }, { x: 4, y: 9, cx: 5, cy: 5 }], order: 0, count: 1, entrance: "pull" }))),
	ResultsRing: () => el(ResultsRing, { data: [{ name: "Wins", value: 9, color: "#0f0" }, { name: "Losses", value: 3, color: "#f00" }], playKey: "a" }),
	Reveal: () => inside(p("Hello")),
	Ripple: () => el(Ripple, { playKey: "a" }, p("Ripple")),
	RollingNumber: () => inside(el(RollingNumber, { value: "1,984" })),
	SankeyStream: () => inside(h("svg", {}, el(SankeyStream, { links: [{ index: 0, pos0: 1, pos1: 2, thickness: 5, value: 3, source: { y1: 0, color: "#0f0" }, target: { y0: 9 } }] }))),
	SeasonPeek: () => el(SeasonPeek, { peek: { label: "Goals", icon: "/g.svg", total: 12, seasons: [{ season: "2023/24", value: 5 }, { season: "2024/25", value: 7 }] }, tile: document.body, onClose: none }),
	SeasonShelf: () => el(SeasonShelf, { seasons: ["2024/25", "2023/24"], name: N[0], hrefFor: String }),
	SeasonStrips: () => el(SeasonStrips, { seasons: [{ season: "2025/26", games: [{ id: "a", opposition: "Oxted", result: "W", scored: 3, conceded: 1, rating: 8.2, goals: 1 }] }], playKey: "a", onAll: none }),
	SharePlane: () => el(SharePlane, { image: "x.png", ratio: 0.8, word: "Shared", onDone: none }),
	ShrinkAway: () => el(ShrinkAway, {}, p("Photo")),
	SignalBall: () => el(SignalBall),
	SinceLastVisit: () => el(SinceLastVisit, { playerName: N[0] }),
	SpringBar: () => inside(h("svg", {}, el(SpringBar, { x: 1, y: 1, width: 9, height: 50, best: true, tag: "Best", memory: new Map() }))),
	StatTable: () => el(StatTable, { entries: [["a", 1]], sortKey: "a", playKey: "a", children: ([key]: [string, number]) => h("tr", { key }, h("td", {}, "i"), h("td", {}, "Goals"), h("td", {}, "1")) }),
	StatTiles: () => el(StatTiles, { playKey: "a" }, h("div", { key: 1 }, el(RollingNumber, { value: 63 }))),
	StreakFlame: () => inside(el(StreakFlame, { current: 4, best: true })),
	SubBoard: () => el(SubBoard, { off: "3.7.1", on: "3.7.2" }),
	TitleCards: () => el(TitleCards, { cards: [{ label: "Goals", value: "9", detail: "Best season" }], playKey: "a" }, p("Below")),
	TopFive: () => inside(el(TopFive, { rows: 2, winner: true }, h("table", { key: 1 }, h("tbody", {}, h("tr", { "data-place": 1 }, h("td", {}, "One")), h("tr", { "data-place": 2 }, h("td", {}, "Two")))))),
	TopPlayersShuffle: () => el(TopPlayersShuffle, { loading: false, players: five, statType: "appearances", skeleton: null, playKey: "a" }),
	TopRing: () => el(TopRing),
	Unfold: () => el(Unfold, { open: true }, h("ul", { key: 1 }, h("li", {}, "One"), h("li", {}, "Two"))),
	VarScreen: () => el(VarScreen),
	WrappedOpening: () => el(WrappedOpening, { period: "2026", calendar: true, firstName: "Luke", onDone: none }),

	FormationDots: () => inside(el(club.FormationDots, { formations: [{ formation: "4-4-2", games: 9, winPercentage: 60 }] })),
	HeadCount: () => el(club.HeadCount, { rows: club.uniquePlayerRows(40, { playersWhoScored: 20 }), playKey: "a" }),
	FinishStamp: () => el(club.FinishStamp, { position: 1, playKey: "a", title: "3rd XI" }, h("table", { key: 1 }, h("tbody", {}, h("tr", { "data-me": true }, h("td", {}, "Us")), h("tr", {}, h("td", {}, "Them"))))),
	MaybeFinishStamp: () => el(club.MaybeFinishStamp, { on: true, position: 2, playKey: "a", title: "3rd XI" }, p("Table")),
	SeasonClimb: () => el(club.SeasonClimb, { finishes: [4, 2, 1].map((position, i) => ({ season: `202${i}/2${i + 1}`, division: "One", position, teams: 10 })), team: "3rd XI" }),
	HomeAwayMeet: () => el(club.HomeAwayMeet, { home: split("Home", 9, 6), away: split("Away", 8, 3), types: [split("League", 12, 7)] }),
	TenureSteps: () => el(club.TenureSteps, { bars: [40, 20, 9, 4], mine: 2, name: N[0] }),
	PitchZones: () => el(club.PitchZones, { stats: ["Goalkeeper", "Defender", "Midfielder", "Forward"].map((position, i) => ({ position, value: 9 + i })) }),
	PairsLink: () => el(club.PairsLink, { pairs: [{ player1: N[0], player2: N[1], winRate: 70, matches: 30 }], playKey: "a", measure: "mostGames", onPick: none }),
	CornerFlag: () => el(clubinfo.CornerFlag, { facts: [["Founded", "1930"]] }),
	BadgeRace: () => el(clubinfo.BadgeRace, { title: "Most badges", rows: N.map((playerName, i) => ({ playerName, count: 9 - i })), playKey: "a", onPick: none }),
	MoreThisWay: () => el(clubinfo.MoreThisWay, { label: "trophies" }, h("div", { className: "overflow-x-auto" }, "Cups")),
	CareerTimeline: () => el(clubinfo.CareerTimeline, { items: [{ season: "2024/25", title: "Captain", gold: true }], playKey: "a" }),
	SquadDeal: () => el(clubinfo.SquadDeal, { players: N.map((playerName, i) => ({ playerName, appearances: 20 - i })), captains: [N[0]], playKey: "a" }),
	LinkKick: () => el(clubinfo.LinkKick, { kicked: 1 }, p("Link")),
	TrophyTurn: () => h("div", {}, el(clubinfo.TrophyTurn), p("Cup winners")),
	PixhamDrop: () => el(clubinfo.PixhamDrop, { href: "/map" }),
	InstallLanding: () => el(home.InstallLanding, { onDone: none }),
	MedalsDrop: () => el(honours.MedalsDrop, { playKey: "a", medals: [{ label: "TOTW", count: 14 }, { label: "Star Man", count: 3 }] }),
	CaptainHuddle: () => el(honours.CaptainHuddle, { playKey: "a", teams: [{ team: "Club Captain", captains: [N[0]] }, { team: "1st XI", captains: [N[1], N[2]] }], onPick: none }),
	StreakFuses: () => el(honours.StreakFuses, { playKey: "a", rows: [{ category: "wins", label: "Winning run", playerName: N[1], value: 9 }], run: "games", tips: {}, tip: "", range: () => "Oct to Feb" }),
	BroadcastScore: () => el(league.BroadcastScore, { team: "3rd XI", opposition: "Oxted", ours: 4, theirs: 1, result: "W", scorers: N[0], playKey: "a" }),
	SeasonTiles: () => el(league.SeasonTiles, { games, playKey: "a", onPick: none }),
	SeasonReplay: () => el(league.SeasonReplay, { table: [1, 2, 3].map((position) => ({ position, team: `Team ${position}`, points: 40 - position * 5 })), us: 1, teamKey: "3s", season: "2025/26" }),
	LastColumnHead: () => h("span", {}, el(league.LastColumnHead)),
	LastColumnCell: () => inside(el(league.LastColumnCell, { row: { points: 30, won: 9, played: 12 }, index: 0 })),
	DealtTable: () => el(league.DealtTable, { playKey: "a" }, h("table", { key: 1 }, h("tbody", {}, h("tr", {}, h("td", {}, "Row"))))),
	LineupRunsOut: () => el(match.LineupRunsOut, { playKey: "a", rows: [[{ name: N[0], shortName: "L Bangs", goals: 2, assists: 1, rating: "8.1", ratingStyle: {}, keeper: false }]], onPick: none, testId: "t", renderPick: () => null }),
	SectionIcon: () => el(panels.SectionIcon, { section: "key-performance-stats", index: 0 }),
	InThePost: () => el(panels.InThePost, { message: "Sent" }),
	KeeperDives: () => el(penalty.KeeperDives, { scored: 5, missed: 1, saved: 1, conceded: 2, shootoutScored: 1, shootoutMissed: 1, shootoutSaved: 1 }),
	MonthPages: () => el(picks.MonthPages, { playKey: "a", month: "October", points: 41 }),
	WeekBuild: () => el(picks.WeekBuild, { week: 12, date: "14 Dec", points: 17, parts: [{ label: "Goals", points: 12 }, { label: "Minutes", points: 5 }] }),
	StartBoard: () => el(picks.StartBoard, { playKey: "a", starts: 40, subs: 8, startRate: 83, winStart: 60, winBench: 40 }),
	StarCover: () => el(picks.StarCover, { playKey: "a", name: N[2], points: 19, onOpen: none }),
	ChalkLines: () => inside(el(picks.ChalkLines)),
	AwardPlate: () => inside(h("table", {}, h("tbody", {}, el(picks.AwardPlate, { index: 0, award: "Golden Boot", first: N[0] }, h("b", { key: 1 }, N[0]))))),
	ScreenPeek: () => el(picks.ScreenPeek, { id: "home", index: 0 }),
	FantasyReceipt: () => el(player.FantasyReceipt, { name: N[0], entries: [{ stat: "Goals", points: 75, value: 14 }, { stat: "Yellow Cards", points: -3, value: 3 }], total: 72 }),
	DefenceShutter: () => el(player.DefenceShutter, { cleanSheets: 12, tiles: [{ label: "Conceded", value: 30 }] }),
	StopwatchMinutes: () => el(player.StopwatchMinutes, { stats: [{ label: "Goal", short: "GOAL", minutes: 194 }], format: String, finish: "Watch" }),
	PositionHeat: () => el(player.PositionHeat, { gk: 0, def: 4, mid: 9, fwd: 20, appearances: 33 }),
	ImpactGap: () => el(player.ImpactGap, { name: N[0], without: 43, withPlayer: 59, delta: 16 }),
	Trio: () => el(player.Trio, { totals: [{ label: "Teams", value: 5 }, { label: "Grounds", value: 30 }], playKey: "a" }),
	GameTypes: () => el(player.GameTypes, { types: [split("League", 20, 9)], places: [split("Home", 11, 6)], totals: [{ label: "Teams", value: 5 }] }),
	CardsDealt: () => el(player.CardsDealt, { yellow: 3, red: 1, appearances: 90 }),
	HonoursBoard: () => el(player.HonoursBoard, { lines: player.honoursOf([{ season: "2024/25", team: "3rd XI" }], []), summary: "One" }),
	Burst: () => inside(el(shared.Burst, { at: 100 })),
	Crest: () => el(shared.Crest, { size: 40 }),
	Face: () => el(shared.Face, { name: N[0] }),
	StepCount: () => inside(el(shared.StepCount, { value: "72", steps: [0, 75, "72"], start: 100, gap: 100 })),
	WhilePlaying: () => inside(el(shared.WhilePlaying, {}, p("Moving"))),
	CountUp: () => inside(el(shared.CountUp, { value: 63, at: 100 })),
	PlayerReceipt: () => el(week.PlayerReceipt, { name: N[0], games: [{ title: "v Oxted", lines: [{ stat: "Goals", value: 2, points: 10 }] }], total: 10 }),
	MonthPodium: () => el(week.MonthPodium, { top: N.slice(0, 3).map((playerName, i) => ({ playerName, score: 40 - i })) }),
	PitchBall: () => el(week.PitchBall, { pitch: createRef() }),
	PointsFrom: () => el(week.PointsFrom, { playKey: "a", lines: [{ stat: "Goals", count: 3, points: 12 }, { stat: "Yellow Cards", count: 1, points: -1 }] }),
	FacePicker: () => el(choose.FacePicker, { recent: [N[0], N[1]], players: [], loading: false, onPick: none }),
	WelcomeBack: () => el(choose.WelcomeBack, { name: N[0], figures: { games: 120, goals: 63, assists: 20 }, onStats: none, onAsk: none, onChange: none }),
	Versus: () => el(choose.Versus, { first: N[0], second: N[1], players: [], loading: false, score: { first: 4, second: 2, level: 1 }, onFirst: none, onSecond: none }),
	LinkTiles: () => el(choose.LinkTiles, { links: [{ id: "main-website", title: "Club", url: "/", description: "News", category: "official" }], onOpen: none, ball: (_: string, inside: ReactElement) => inside }),
	TopicPicker: () => el(ask.TopicPicker, { onAsk: none }),
	ChatThread: () => el(ask.ChatThread, { asked: 1, waiting: null, turns: [{ id: 1, question: "Goals?", answer: "You scored 63 goals.", value: "63" }] }),
	AskNext: () => el(ask.AskNext, { questions: ["What are my full stats?"], onAsk: none }),
	FlapScore: () => inside(el(week.FlapScore, { value: 12, index: 0 })),
};

/** Says or offers something different when animation is off, on purpose. */
const DIFFERS = new Set(["MotionSettingsCard", "SeasonReplay"]);
/** Only ever shown by a caller that has checked animation is on. */
const CALLER_CHECKS = new Set(["InstallLanding"]);
/** Moments rather than parts of the page: there while they play and gone after, or never there without animation. */
const MOMENTS = new Set(["CrestForgeOpener", "BadgeUnlock", "SharePlane", "InstallLanding", "InThePost", "WhilePlaying", "WrappedOpening", "Burst", "MotionRoot"]);

const settle = async (ms: number): Promise<void> => {
	await act(async () => {
		await jest.advanceTimersByTimeAsync(ms);
	});
};
const states = (): string[] => Array.from(document.querySelectorAll<HTMLElement>("[data-mo]")).map((e) => e.dataset.mo ?? "");
/** The words on the page as a person reads them, whatever is only there for show left out. */
const words = (): string => {
	const copy = document.body.cloneNode(true) as HTMLElement;
	copy.querySelectorAll("[aria-hidden='true'], style").forEach((e) => e.remove());
	return copy.textContent?.replace(/\s+/g, " ").trim() ?? "";
};

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(cleanup);

it("covers every component in components/motion", () => {
	const root = path.join(process.cwd(), "components/motion");
	const files = [root, path.join(root, "scenes")].flatMap((dir) => fs.readdirSync(dir).flatMap((f) => (f.endsWith(".tsx") ? [path.join(dir, f)] : [])));
	const names = files.flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/^export (?:default )?function ([A-Z]\w*)/gm)].map((m) => m[1]));
	expect(names.length).toBeGreaterThan(80);
	expect(names.filter((n) => !(n in ANIMATIONS))).toEqual([]);
});

describe.each(Object.keys(ANIMATIONS))("%s", (name) => {
	const make = ANIMATIONS[name];

	it("plays, then ends on exactly what a person without animation sees", async () => {
		device.reduced = true;
		const still = render(make());
		await settle(100);
		const wanted = words();
		expect(states().every((s) => s === "done")).toBe(true);
		still.unmount();

		device.reduced = false;
		render(make());
		await settle(16);
		if (states().length > 0) expect(states()).toContain("play");
		await settle(15000);
		expect(states().every((s) => s === "done")).toBe(true);
		if (!MOMENTS.has(name) && !DIFFERS.has(name)) expect(words()).toBe(wanted);
		expect(document.querySelectorAll("[data-motion-particles]")).toHaveLength(0);
	});

	it.each(["reduced motion on the phone", "Animations off in Settings"])("keeps still with %s", async (how) => {
		if (how.startsWith("reduced")) device.reduced = true;
		else setMotionLevel("calm");
		render(make());
		await settle(4000);
		if (CALLER_CHECKS.has(name)) return;
		expect(moves).toHaveLength(0);
		expect(drawn.canvases).toBe(0);
		expect(states().every((s) => s === "done")).toBe(true);
	});

	it("waits until it is scrolled to, and plays only once a visit", async () => {
		device.onScreen = false;
		const first = render(make());
		await settle(3000);
		if (states().length === 0) return;
		expect(states().every((s) => s === "armed")).toBe(true);
		await act(async () => scrollIntoSight());
		expect(states()).toContain("play");
		first.unmount();
		render(make());
		await settle(16);
		expect(states().every((s) => s === "done")).toBe(true);
	});
});

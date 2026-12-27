/** When the opening crest plays: every time the app is opened, in full the first time each day and quickly after that. */
export type OpenerKind = "full" | "quick";

export const OPENER_DAY_KEY = "opener-day";
/** Coming back after this long away counts as opening the app again. */
export const OPENER_AWAY_MS = 30 * 60 * 1000;

type Opening = {
	today: string;
	/** Local day it last played to the end (or was skipped). */
	seenDay: string | null;
	/** False when the home screen was reached from another page, not by opening it. */
	openedHere: boolean;
	/** How the browser got here: "navigate", "reload", "back_forward" or "prerender". */
	navigation: string;
};

export function openerKind({ today, seenDay, openedHere, navigation }: Opening): OpenerKind | null {
	if (seenDay !== today) return "full";
	return openedHere && navigation !== "back_forward" ? "quick" : null;
}

/** How this page load began, for `openerKind`. */
export function howOpened(): Pick<Opening, "openedHere" | "navigation"> {
	const entry = typeof performance.getEntriesByType === "function" ? (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined) : undefined;
	if (!entry) return { openedHere: false, navigation: "navigate" };
	let path = "";
	try {
		path = new URL(entry.name).pathname;
	} catch {
		/* no usable address: treat as reached from elsewhere */
	}
	return { openedHere: path === "/", navigation: entry.type };
}

/**
 * Runs before the first paint: covers the home screen in the opener's own background so the page is not seen
 * for a moment first. app/motion.css lifts the cover by itself if the opener never takes over.
 */
export function openerCoverScript(version: string): string {
	return `(function(){try{var d=document.documentElement,s=localStorage;if(location.pathname!=="/"||navigator.webdriver||s.getItem("dorkinians-accepted-app-version")!==${JSON.stringify(version)}||s.getItem("dorkinians-motion-level")==="calm"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;var n=performance.getEntriesByType("navigation")[0];if(n&&n.type==="back_forward")return;d.setAttribute("data-opening","true")}catch(e){}})();`;
}

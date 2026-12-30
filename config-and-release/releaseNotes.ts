/**
 * Release notes, newest first: one entry per version, kept in the repo next to package.json "version".
 *
 * Releasing:
 *   1. Bump "version" in package.json (smallest bump that fits, usually a patch).
 *   2. Add an entry for that version at the TOP of RELEASE_NOTES.
 *   3. `npm run check:feature-version` fails if package.json's version has no entry here.
 *
 * These notes are bundled with the build. The update toast asks the new deployment for its version and
 * notes (/api/app-version), and Settings lists them, so no sheet edit or reseed is needed.
 */

import { versionsMatch } from "@/lib/utils/releaseNotes";

export type ReleaseNote = {
	/** "3.6.3", or a short form such as "3.4" for older releases (matched with versionsMatch). */
	version: string;
	notes: string;
	/** Optional ISO date (YYYY-MM-DD) the release went live. */
	date?: string;
};

export const RELEASE_NOTES: ReleaseNote[] = [
	{
		version: "3.7.2",
		notes: "The stats come to life: a new opening, animated charts and numbers across the site, a season replay for past league tables, every Wrapped slide with its own moment, sort the full stats tables by tapping a heading, choose how fast Wrapped plays, tear or cut the ticket to open it, pull down to refresh, watch the filter panel count the games left as you choose, and see what has changed since your last visit. Every page loads as a chalk sketch of itself, squad cards show goals and assists, tap a headline number to see it season by season, open out your team's last ten results, tap a badge to turn it over, and pull past Wrapped seasons off the shelf. See every game you have played as a line of bars for each season, sort a title winning squad by games, goals or assists, and see where last season finished until the first new league table arrives. One house style now runs across every page: new line-drawn icons, one style of heading, button and drop-down, one colour for each result, and no tiny text. Team pages tuck their controls away as you scroll, recordings have a button for each season, and your miles are driven across the map. The home page welcomes you back with your numbers, finds a player from the first letter, and answers questions as a conversation that suggests what to ask next. Player Comparison ends in a final score, Players of the Month puts the top three on trading cards you can turn over, shows any score as one bar of colours you can tap, and measures everyone else against the winner, Useful Links is a wall of tiles, and each badge has a line showing how far there is to go. Games settled by a shootout now say so, with the score on penalties. Each section waits until you reach it before it moves. Animations can be turned off in Settings",
	},
	{
		version: "3.7.1",
		notes: "Share player, team and club stats as a graphic, faster stats pages, and security improvements",
	},
	{
		version: "3.7.0",
		notes: "Player photos now come from the stats sheet, the layout is tidier on laptops and large screens, pop-up hints and menus stay on screen, and a security update to the site framework",
	},
	{
		version: "3.6.2",
		notes: "Wrapped leaves out friendlies by default (with a checkbox to include them) and picks your best month by fantasy points",
	},
	{ version: "3.6.1", notes: "New features now appear once you accept the app update" },
	{ version: "3.6.0", notes: "Player images being added" },
	{
		version: "3.5.0",
		notes: "Speed improvements and update to show latest league tables as FA widget because they're little bitches who don't expose the data any other way",
	},
	{ version: "3.4", notes: "Vet XI stats added thanks to the persistence of Matt Morley" },
	{
		version: "3.3",
		notes: "Add Player Profile page, achievement badges and Season Wrapped feature. Improved the layout on desktop and tablet devices",
	},
	{ version: "3.2", notes: "Various minor improvements and bug fixes" },
	{
		version: "3.1",
		notes: 'Added "All Games" feature that lets players see all of the games they have played in along with who they played with',
	},
	{ version: "3.0", notes: "New website published with improved speed, added chatbot and analysis functionality" },
	{ version: "2.2", notes: "All Seasons and Season TOTWs added" },
	{ version: "2.1", notes: 'New "Open Goals" stat added and corrected actual goals stat to include penalties scored' },
	{
		version: "2.0",
		notes: "New stats sheet connection set up with each team's captains maintaining stats. Points for keeper saves added as per FPL rules",
	},
	{ version: "1.8", notes: "Re-added friendly goals to all stats count." },
	{
		version: "1.7",
		notes: "Fixed Star Man to look for the most Fantasy Adjusted points instead of match the first found player with that score to appease Kieran Mackrell.",
	},
	{
		version: "1.6",
		notes: "Next fixtures section removed as not updating correctly from FA site. Fix so that players who play two games in a weekend get points combined in TOTW.",
	},
	{ version: "1.5", notes: "Club Captains and Awards added." },
	{ version: "1.4", notes: "Team of the Week tab added." },
	{ version: "1.3", notes: "Full club given access." },
	{ version: "1.2", notes: "First users given access." },
	{ version: "1.1", notes: "Published onto dorkiniansfcstats.co.uk." },
	{ version: "1.0", notes: "Initial launch of site." },
];

/** The notes for exactly this version ("3.6" matches "3.6.0"), or null. */
export function getBundledReleaseNote(version: string | null | undefined): ReleaseNote | null {
	if (!version) return null;
	return RELEASE_NOTES.find((r) => versionsMatch(r.version, version)) ?? null;
}

export type ReleaseNoteGroup = {
	/** Major version number, e.g. 3 for 3.7.0 and 3.4. */
	major: number;
	releases: ReleaseNote[];
};

/** RELEASE_NOTES grouped by major version, newest major first, keeping each group's newest-first order. */
export function groupReleaseNotesByMajor(notes: ReleaseNote[] = RELEASE_NOTES): ReleaseNoteGroup[] {
	const groups: ReleaseNoteGroup[] = [];
	for (const note of notes) {
		const major = Number.parseInt(note.version, 10);
		const last = groups[groups.length - 1];
		if (last && last.major === major) last.releases.push(note);
		else groups.push({ major, releases: [note] });
	}
	return groups;
}

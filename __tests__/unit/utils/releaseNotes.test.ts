// Unit tests for parsing SiteDetail.versionReleaseDetails (newest-first "vX.Y - text" changelog).

import { getReleaseEntry, normaliseVersion, parseReleaseNotes } from "@/lib/utils/releaseNotes";

const CHANGELOG = [
	"v3.6 - Player images being added",
	"v3.5 - Speed improvements and update to show latest league tables as FA widget",
	"v3.4 - Vet XI stats added",
	"v3.1 - Added \"All Games\" feature - see all of the games played",
	"v1.0 - Initial launch of site.",
].join("\n");

describe("Unit - releaseNotes", () => {
	test("parses each version line into an entry, newest first", () => {
		const entries = parseReleaseNotes(CHANGELOG);
		expect(entries.map((e) => e.version)).toEqual(["3.6", "3.5", "3.4", "3.1", "1.0"]);
		expect(entries[0].details).toBe("Player images being added");
		// A hyphen inside the description is not a separator.
		expect(entries[3].details).toBe('Added "All Games" feature - see all of the games played');
	});

	test("newest entry: text after 'v3.6 - ' and before 'v3.5'", () => {
		expect(getReleaseEntry(CHANGELOG)).toEqual({ version: "3.6", details: "Player images being added" });
	});

	test("picks the entry matching SiteDetail.versionNumber, with or without a v", () => {
		expect(getReleaseEntry(CHANGELOG, "v3.5")?.version).toBe("3.5");
		expect(getReleaseEntry(CHANGELOG, "3.4")?.details).toBe("Vet XI stats added");
	});

	test("falls back to the newest entry when versionNumber is not in the changelog", () => {
		expect(getReleaseEntry(CHANGELOG, "9.9")?.version).toBe("3.6");
	});

	test("keeps wrapped description lines with their version and handles CRLF", () => {
		const text = "v3.7 - First line\r\n  continued here\r\n\r\nv3.6 - Older";
		expect(getReleaseEntry(text)).toEqual({ version: "3.7", details: "First line\n  continued here" });
	});

	test("accepts en dash, em dash and colon separators", () => {
		expect(parseReleaseNotes("V2.0 – A\n2.1 — B\nv2.2: C").map((e) => [e.version, e.details])).toEqual([
			["2.0", "A"],
			["2.1", "B"],
			["2.2", "C"],
		]);
	});

	test("returns null when there are no version lines", () => {
		expect(getReleaseEntry("Just some notes")).toBeNull();
		expect(getReleaseEntry("")).toBeNull();
		expect(getReleaseEntry(null)).toBeNull();
	});

	test("normaliseVersion strips a leading v and whitespace", () => {
		expect(normaliseVersion(" v3.6 ")).toBe("3.6");
		expect(normaliseVersion("3.6")).toBe("3.6");
		expect(normaliseVersion(undefined)).toBe("");
	});
});

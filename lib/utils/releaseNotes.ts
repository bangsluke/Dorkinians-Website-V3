/**
 * SiteDetail.versionReleaseDetails is a changelog, newest first, one entry per version:
 *
 *   v3.6 - Player images being added
 *   v3.5 - Speed improvements and ...
 *
 * An entry runs from its "vX.Y - " line up to the next version line, so a description that wraps
 * onto extra lines stays with its version. Text before the first version line is ignored.
 */

export type ReleaseEntry = { version: string; details: string };

// "v3.6 - text", "3.6 – text", "V3.6.1: text". The separator is required so a description line
// that happens to start with a number isn't read as a new version.
const VERSION_LINE = /^\s*v?(\d+(?:\.\d+)*)\s*[-–—:]\s*(.*)$/i;

/** "v3.6", "V3.6 ", "3.6" → "3.6". */
export function normaliseVersion(value: string | null | undefined): string {
	return String(value ?? "")
		.trim()
		.replace(/^v/i, "")
		.trim();
}

export function parseReleaseNotes(text: string | null | undefined): ReleaseEntry[] {
	const entries: Array<{ version: string; lines: string[] }> = [];
	for (const line of String(text ?? "").split(/\r?\n/)) {
		const match = VERSION_LINE.exec(line);
		if (match) {
			entries.push({ version: match[1], lines: [match[2]] });
		} else if (entries.length > 0) {
			entries[entries.length - 1].lines.push(line);
		}
	}
	return entries.map(({ version, lines }) => ({ version, details: lines.join("\n").trim() }));
}

/**
 * The entry for `versionNumber` (SiteDetail.versionNumber) if the changelog has one, otherwise the
 * newest (first) entry. Null when the text has no version lines at all.
 */
export function getReleaseEntry(
	text: string | null | undefined,
	versionNumber?: string | null,
): ReleaseEntry | null {
	const entries = parseReleaseNotes(text);
	if (entries.length === 0) return null;
	const wanted = normaliseVersion(versionNumber);
	return (wanted && entries.find((e) => e.version === wanted)) || entries[0];
}

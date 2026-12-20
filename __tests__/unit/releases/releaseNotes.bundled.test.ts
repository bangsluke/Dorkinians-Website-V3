// The release notes bundled in lib/config-and-release/releaseNotes.ts must cover the version being shipped.
import { readFileSync } from "fs";
import { getBundledReleaseNote, groupReleaseNotesByMajor, RELEASE_NOTES } from "@/lib/config-and-release/releaseNotes";

describe("Unit - bundled release notes", () => {
	test("package.json's version has release notes", () => {
		const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
		expect(getBundledReleaseNote(version)?.notes).toBeTruthy();
	});

	test("short versions match their full form", () => {
		expect(getBundledReleaseNote("3.4.0")?.notes).toBe("Vet XI stats added thanks to the persistence of Matt Morley");
		expect(getBundledReleaseNote("9.9.9")).toBeNull();
		expect(getBundledReleaseNote(null)).toBeNull();
	});

	test("entries are newest first with no duplicate versions", () => {
		const parts = (v: string) => v.split(".").map((n) => Number.parseInt(n, 10) || 0);
		const cmp = (a: string, b: string) => {
			const pa = parts(a);
			const pb = parts(b);
			for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
				const d = (pa[i] ?? 0) - (pb[i] ?? 0);
				if (d !== 0) return d;
			}
			return 0;
		};
		for (let i = 1; i < RELEASE_NOTES.length; i++) {
			expect(cmp(RELEASE_NOTES[i - 1].version, RELEASE_NOTES[i].version)).toBeGreaterThan(0);
		}
	});
});

describe("Unit - groupReleaseNotesByMajor", () => {
	test("groups consecutive releases under their major version, newest first", () => {
		const groups = groupReleaseNotesByMajor([
			{ version: "3.7.0", notes: "a" },
			{ version: "3.4", notes: "b" },
			{ version: "2.0", notes: "c" },
			{ version: "1.1", notes: "d" },
			{ version: "1.0", notes: "e" },
		]);
		expect(groups.map((g) => [g.major, g.releases.map((r) => r.version)])).toEqual([
			[3, ["3.7.0", "3.4"]],
			[2, ["2.0"]],
			[1, ["1.1", "1.0"]],
		]);
	});

	test("the bundled notes cover every major from the current one down to 1", () => {
		expect(groupReleaseNotesByMajor().map((g) => g.major)).toEqual([3, 2, 1]);
	});
});

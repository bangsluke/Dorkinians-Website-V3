const NUMERALS = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];
const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
const OTHER_TEAM = new RegExp(`\\b(${[...ORDINALS.slice(2), ...NUMERALS.slice(2)].join("|")})\\b`);

/** This XI's row (team key "1s" to "8s"). Two Dorkinians teams have shared a division, so the club name alone isn't enough. */
export function findDorkiniansRow<T extends { team: string }>(table: T[], teamKey: string): T | undefined {
	const number = Number.parseInt(teamKey, 10);
	return table.find((entry) => {
		const name = entry.team.toLowerCase();
		if (!name.includes("dorkinians")) return false;
		// The 1st XI is listed as just "Dorkinians"
		return number === 1 ? !OTHER_TEAM.test(name) : new RegExp(`\\b(${ORDINALS[number]}|${NUMERALS[number]})\\b`).test(name);
	});
}

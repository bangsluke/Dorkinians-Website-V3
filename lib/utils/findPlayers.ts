/** Lower case, without accents or apostrophes, so a name is found however it is typed. */
const plain = (text: string): string =>
	text
		.normalize("NFD")
		.replace(/[\u0300-\u036f'’]/g, "")
		.toLowerCase()
		.trim();

/** Everyone whose name has these letters in it. Names with a word that starts with them come first. */
export function findPlayers<T extends { playerName: string }>(players: readonly T[], typed: string): T[] {
	const q = plain(typed);
	if (!q) return [];
	const place = (name: string): number => {
		const n = plain(name);
		if (n.startsWith(q)) return 0;
		if (n.split(/[\s-]+/).some((word) => word.startsWith(q))) return 1;
		return n.includes(q) ? 2 : 3;
	};
	return players
		.map((player) => ({ player, at: player.playerName ? place(player.playerName) : 3 }))
		.filter(({ at }) => at < 3)
		.sort((a, b) => a.at - b.at || a.player.playerName.localeCompare(b.player.playerName))
		.map(({ player }) => player);
}

const VALID_TIERS = new Set(["bronze", "silver", "gold", "diamond"]);

export function parseBadgeId(badgeId: string): { badgeKey: string; tier: string } | null {
	const parts = String(badgeId).split("_");
	const tier = parts[parts.length - 1] ?? "";
	if (!VALID_TIERS.has(tier)) return null;
	const badgeKey = parts.slice(0, -1).join("_");
	return badgeKey ? { badgeKey, tier } : null;
}

export function isFirstXiLabel(value: string): boolean {
	const normalized = value.trim().toLowerCase();
	return normalized === "1s" || normalized === "1st xi" || normalized === "1st";
}

export function isVetXiLabel(value: string): boolean {
	return value.trim().toLowerCase() === "vet xi";
}

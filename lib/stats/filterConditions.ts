// Build filter conditions for Cypher query
export function buildFilterConditions(filters: any, params: any): string[] {
	const conditions: string[] = [];

	if (!filters) {
		return conditions;
	}

	// Time Range filters
	if (filters.timeRange) {
		const { type, seasons, beforeDate, afterDate, startDate, endDate } = filters.timeRange;

		if (type === "season" && seasons && seasons.length > 0) {
			conditions.push(`f.season IN $seasons`);
			params.seasons = seasons;
		} else if (type === "beforeDate" && beforeDate) {
			conditions.push(`f.date <= $beforeDate`);
			params.beforeDate = beforeDate;
		} else if (type === "afterDate" && afterDate) {
			conditions.push(`f.date >= $afterDate`);
			params.afterDate = afterDate;
		} else if (type === "betweenDates" && startDate && endDate) {
			conditions.push(`f.date >= $startDate AND f.date <= $endDate`);
			params.startDate = startDate;
			params.endDate = endDate;
		}
	}

	// Team filters
	if (filters.teams && filters.teams.length > 0) {
		conditions.push(`f.team IN $teams`);
		params.teams = filters.teams;
	}

	// Location filters
	if (filters.location && filters.location.length > 0) {
		const locationConditions = filters.location.map((loc: string) => (loc === "Home" ? 'f.homeOrAway = "Home"' : 'f.homeOrAway = "Away"'));
		conditions.push(`(${locationConditions.join(" OR ")})`);
	}

	// Opposition filters
	if (filters.opposition) {
		const mode = filters.opposition.mode ?? "all";
		if (mode === "team" && filters.opposition.searchTerm) {
			conditions.push(`toLower(f.opposition) CONTAINS toLower($oppositionSearch)`);
			params.oppositionSearch = filters.opposition.searchTerm;
		} else if (mode === "club" && filters.opposition.searchTerm) {
			// Join with OppositionDetails to filter by shortTeamName
			// Need to match OppositionDetails node and check shortTeamName
			conditions.push(`EXISTS {
				MATCH (od:OppositionDetails {graphLabel: $graphLabel})
				WHERE od.opposition = f.opposition 
				AND od.shortTeamName IS NOT NULL
				AND od.shortTeamName <> ''
				AND toLower(od.shortTeamName) CONTAINS toLower($oppositionSearch)
			}`);
			params.oppositionSearch = filters.opposition.searchTerm;
		}
	}

	// Competition filters
	if (filters.competition) {
		const mode = filters.competition.mode ?? "types";
		if (mode === "types" && filters.competition.types && filters.competition.types.length > 0) {
			conditions.push(`f.compType IN $compTypes`);
			params.compTypes = filters.competition.types;
		} else if (mode === "individual" && filters.competition.searchTerm && filters.competition.searchTerm.trim()) {
			conditions.push(`toLower(f.competition) CONTAINS toLower($competitionSearch)`);
			params.competitionSearch = filters.competition.searchTerm.trim();
		}
	}

	// Result filters
	if (filters.result && filters.result.length > 0) {
		const resultMapping: { [key: string]: string } = {
			Win: "W",
			Draw: "D",
			Loss: "L",
		};
		const resultValues = filters.result.map((r: string) => resultMapping[r]).filter(Boolean);
		if (resultValues.length > 0) {
			conditions.push(`f.result IN $results`);
			params.results = resultValues;
		}
	}

	// Position filters
	if (filters.position && filters.position.length > 0) {
		conditions.push(`md.class IN $positions`);
		params.positions = filters.position;
	}

	return conditions;
}

/** Split Cypher filter snippets for appearance-slot queries (allow `md IS NULL` only for f-only conditions). */
export function partitionFilterConditions(conditions: string[]): { fixture: string[]; matchDetail: string[] } {
	const matchDetail = conditions.filter((c) => c.includes("md."));
	const fixture = conditions.filter((c) => !c.includes("md."));
	return { fixture, matchDetail };
}

/** Stats that borrow another stat's picture in the old set, but have one of their own in the line-drawn set. */
const OWN: Record<string, string> = {
	PlayerStarts: "Starts",
	PlayerSubApps: "SubAppearance",
	PlayerStartRatePct: "StartRate",
	PlayerWinRateStarting: "WinRateStarting",
	PlayerWinRateBench: "WinRateBench",
	PlayerGraphImpactDelta: "Impact",
	PlayerGraphImpactRates: "ImpactRates",
	PlayerGraphBestPartner: "BestPartner",
	PlayerAvgMatchRating: "AverageRating",
	PlayerHighMatchRating: "HighRating",
	PlayerMatchesRated8Plus: "RatedEightPlus",
	Form: "Form",
	MOMperAPP: "MoMPerAppearance",
	YperAPP: "YellowCardPerAppearance",
	RperAPP: "RedCardPerAppearance",
	SAVESperAPP: "SavesPerAppearance",
	OGperAPP: "OwnGoalPerAppearance",
	CLSperAPP: "CleanSheetPerAppearance",
	PSCperAPP: "PenaltiesScoredPerAppearance",
	PMperAPP: "PenaltiesMissedPerAppearance",
	PCOperAPP: "PenaltiesConcededPerAppearance",
	PSVperAPP: "PenaltiesSavedPerAppearance",
	"PS-PSC": "PenaltyShootoutPenaltiesScored",
	PlayerGoalsPer90: "GoalsPer90",
	PlayerAssistsPer90: "AssistsPer90",
	PlayerGI90: "GoalInvolvementsPer90",
	PlayerFTP90: "FantasyPointsPer90",
	PlayerCards90: "CardsPer90",
	PlayerMoM90: "MoMPer90",
	PlayerSaves90: "SavesPer90",
	PlayerCleanSheets90: "CleanSheetPer90",
	PlayerConceded90: "ConcededPer90",
};

/**
 * The picture for a stat. With the matchday look that is one line-drawn set in club yellow, with a different picture
 * for every stat (public/stat-icons/line); older devices keep the set they have. `stat` is the key in `statObject`.
 */
export function statIconSrc(iconName: string, matchday: boolean, stat?: string): string {
	if (!matchday) return `/stat-icons/${iconName}.svg`;
	return `/stat-icons/line/${stat && OWN[stat] ? `${OWN[stat]}-Icon` : iconName}.svg`;
}

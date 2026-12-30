/** Questions to start from on the home page, by topic. Each one is written once, and is one the site can answer about whoever is chosen. */
export const askTopics: { topic: string; questions: string[] }[] = [
	{
		topic: "Goals",
		questions: ["What was my most prolific season?", "How many hattricks have I scored?", "How many goals have I scored away from home?", "What opposition have I scored the most goals against?"],
	},
	{
		topic: "Teammates",
		questions: ["Who have I played the most games with?", "Which player have I had the highest win percentage with?", "How many players have I played with?"],
	},
	{
		topic: "Opponents",
		questions: ["What opposition have I played against the most?", "Which team have I kept the most clean sheets against?"],
	},
	{
		topic: "Runs",
		questions: ["What's the longest consecutive streak of weekends that I've played in a row?", "What is my longest goal scoring streak?", "What is my longest assisting run of games?", "How many clean sheets have I had in a row?"],
	},
	{
		topic: "Teams",
		questions: ["What team have I played for most?", "What position is my highest league finish?", "How many leagues have I won?"],
	},
	{
		topic: "Seasons",
		questions: ["Which season did I play the most minutes?", "Which season did I appear in the most matches?", "Which season did I record my highest combined goals + assists total?", "What are my full stats?"],
	},
	{
		topic: "Honours",
		questions: ["How many times have I been in Team of the Week?", "What's the highest score I have had in a week?", "How many awards have I won?"],
	},
];

/** What a question typed by hand is about. */
const ABOUT: [RegExp, string][] = [
	[/streak|in a row|consecutive|longest run/i, "Runs"],
	[/season/i, "Seasons"],
	[/opposition|against|opponent/i, "Opponents"],
	[/\bwith\b|teammate|partner/i, "Teammates"],
	[/award|team of the week|totw|man of the match|\bmom\b/i, "Honours"],
	[/\bteams?\b|league|\bxi\b|\b\d(st|nd|rd|th)?s\b/i, "Teams"],
	[/goal|score|hat-?trick|assist/i, "Goals"],
];
const plain = (question: string): string => question.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** The same question, however it was typed. */
export const sameQuestion = (a: string, b: string): boolean => plain(a) === plain(b);
/** Leaves out any question that is in `done`. */
export const notAsked = (questions: readonly string[], done: readonly string[]): string[] => questions.filter((q) => !done.some((d) => sameQuestion(d, q)));

/** Two questions to ask after this one: another on the same thing, and one from the next topic along. Never one already asked. */
export function nextQuestions(asked: string, before: readonly string[] = []): string[] {
	const done = [...before, asked];
	const listed = askTopics.findIndex((t) => t.questions.some((q) => sameQuestion(q, asked)));
	const about = ABOUT.find(([words]) => words.test(asked))?.[1];
	const at = Math.max(0, listed >= 0 ? listed : askTopics.findIndex((t) => t.topic === about));
	const left = askTopics.map((_, i) => notAsked(askTopics[(at + i) % askTopics.length].questions, done));
	const [here, ...others] = left;
	return [here[0], ...others.map((qs) => qs[0]), ...left.flat()].filter((q, i, all): q is string => Boolean(q) && all.indexOf(q) === i).slice(0, 2);
}

import type { ChatbotResponse } from "@/lib/services/chatbotService";

/** The number or name an answer comes down to, to show large. Nothing if the answer does not say the same thing itself. */
export function answerHeadline(response: Pick<ChatbotResponse, "answer" | "answerValue">): string | null {
	const { answerValue, answer } = response;
	if (answerValue == null || !answer) return null;
	const said = answer.toLowerCase();
	const ways = typeof answerValue === "number" ? [answerValue.toLocaleString("en-GB", { maximumFractionDigits: 2 }), String(answerValue)] : [answerValue.trim()];
	return ways.find((way) => way.length > 0 && way.length <= 24 && isWhole(said, way.toLowerCase())) ?? null;
}

/** "4" is in "scored 4 goals", but not in "2024" or "4.5". */
function isWhole(text: string, part: string): boolean {
	for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
		const before = text.slice(0, at);
		const after = text.slice(at + part.length);
		if (!/[a-z0-9]$|\d[.,]$/.test(before) && !/^[a-z0-9]|^[.,]\d/.test(after)) return true;
	}
	return false;
}

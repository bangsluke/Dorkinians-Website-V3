import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/session";
import { unansweredQuestionLogger } from "../../../../lib/services/unansweredQuestionLogger";

export async function GET(_request: NextRequest) {
	const denied = await requireAdminSession();
	if (denied) return denied;

	try {
		const questions = await unansweredQuestionLogger.getUnansweredQuestions();

		return NextResponse.json({
			success: true,
			data: questions,
			count: questions.length,
		});
	} catch (error) {
		console.error("❌ Error fetching unanswered questions:", error);
		return NextResponse.json(
			{
				success: false,
				error: "Unanswered questions request failed",
			},
			{ status: 500 },
		);
	}
}

export async function DELETE(request: NextRequest) {
	const denied = await requireAdminSession();
	if (denied) return denied;

	try {
		const { searchParams } = new URL(request.url);
		const timestamp = searchParams.get("timestamp");

		if (timestamp) {
			// Delete a single question by timestamp
			await unansweredQuestionLogger.clearQuestion(timestamp);

			return NextResponse.json({
				success: true,
				message: "Question cleared successfully",
			});
		} else {
			// Delete all questions
			await unansweredQuestionLogger.clearAllQuestions();

			return NextResponse.json({
				success: true,
				message: "All unanswered questions cleared successfully",
			});
		}
	} catch (error) {
		console.error("❌ Error clearing unanswered questions:", error);
		return NextResponse.json(
			{
				success: false,
				error: "Unanswered questions request failed",
			},
			{ status: 500 },
		);
	}
}


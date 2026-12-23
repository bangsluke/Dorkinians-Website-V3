import { NextRequest, NextResponse } from "next/server";
import { fetchSeeder } from "@/lib/admin/seederClient";
import { isAllowedSeederPath } from "@/lib/admin/seederEndpoints";
import { requireAdminSession } from "@/lib/auth/session";
import { csrfProtection } from "@/lib/middleware/csrf";
import { logError } from "@/lib/utils/logger";
import { NO_STORE } from "@/lib/utils/publicCacheHeaders";

type Context = { params: Promise<{ path: string[] }> };

async function forward(method: "GET" | "POST", context: Context): Promise<NextResponse> {
	const denied = await requireAdminSession();
	if (denied) return denied;

	const path = (await context.params).path.join("/");
	const headers = { "Cache-Control": NO_STORE };
	if (!isAllowedSeederPath(method, path)) {
		return NextResponse.json({ success: false, error: "Not found" }, { status: 404, headers });
	}

	try {
		const response = await fetchSeeder(path, { method, body: method === "POST" ? "{}" : undefined });
		return new NextResponse(await response.text(), {
			status: response.status,
			headers: { ...headers, "Content-Type": response.headers.get("content-type") ?? "application/json" },
		});
	} catch (error) {
		logError("Seeder request failed", error);
		return NextResponse.json({ success: false, error: "The seeding service did not respond" }, { status: 502, headers });
	}
}

export async function GET(_request: NextRequest, context: Context) {
	return forward("GET", context);
}

export async function POST(request: NextRequest, context: Context) {
	return csrfProtection(request) ?? forward("POST", context);
}

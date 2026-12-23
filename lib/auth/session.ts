import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { appConfig } from "@/config-and-release/config";
import { NO_STORE } from "@/lib/utils/publicCacheHeaders";

// Get session server-side
export async function getSession() {
	return await auth();
}

// Check that the signed-in user is the site admin, not merely signed in
export async function isAuthorized(): Promise<boolean> {
	const session = await getSession();
	const email = session?.user?.email?.toLowerCase();
	return !!email && email === appConfig.contact.toLowerCase();
}

/** Guard for admin API routes: returns a 401 response to send back, or null when the caller is the admin. */
export async function requireAdminSession(): Promise<NextResponse | null> {
	if (await isAuthorized()) {
		return null;
	}
	return NextResponse.json(
		{ success: false, error: "Unauthorized", message: "Sign in as the site admin and try again." },
		{ status: 401, headers: { "Cache-Control": NO_STORE } },
	);
}

import { NextResponse } from "next/server";

/**
 * The version of the build this deployment is running (package.json "version", injected as
 * NEXT_PUBLIC_APP_VERSION by next.config.mjs). A browser still on the old service worker calls this
 * to learn which version is waiting, since its own bundle only knows the version it was built with.
 */
export async function GET() {
	return NextResponse.json(
		{ version: process.env.NEXT_PUBLIC_APP_VERSION ?? null },
		{ headers: { "Cache-Control": "no-cache, no-store, must-revalidate" } },
	);
}

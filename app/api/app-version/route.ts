import { NextResponse } from "next/server";
import { getBundledReleaseNote } from "@/config-and-release/releaseNotes";

/**
 * The version of the build this deployment is running (package.json "version", injected as
 * NEXT_PUBLIC_APP_VERSION by next.config.mjs) and its release notes from config-and-release/releaseNotes.ts.
 * A browser still on the old service worker calls this to learn which version is waiting and what it
 * brings, since its own bundle only knows the version and notes it was built with.
 */
export async function GET() {
	const version = process.env.NEXT_PUBLIC_APP_VERSION ?? null;
	const releaseNotes = getBundledReleaseNote(version)?.notes ?? null;
	return NextResponse.json(
		{ version, releaseNotes, commit: process.env.APP_COMMIT || null },
		{ headers: { "Cache-Control": "no-cache, no-store, must-revalidate" } },
	);
}

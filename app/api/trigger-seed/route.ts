import { NextRequest, NextResponse } from "next/server";
import { seedApiRateLimiter } from "@/lib/middleware/rateLimiter";
import { appConfig } from "@/config-and-release/config";
import { sanitizeError } from "@/lib/utils/errorSanitizer";
import { log, logError, logRequest } from "@/lib/utils/logger";
import { csrfProtection } from "@/lib/middleware/csrf";
import { requireAdminSession } from "@/lib/auth/session";
import { fetchSeeder } from "@/lib/admin/seederClient";

export async function POST(request: NextRequest) {
	// Apply rate limiting
	const rateLimitResponse = await seedApiRateLimiter(request);
	if (rateLimitResponse) {
		return rateLimitResponse;
	}

	// Admin only: scheduled runs use the Netlify function and its own secret instead
	const denied = await requireAdminSession();
	if (denied) return denied;

	// CSRF protection for state-changing endpoint
	const csrfResponse = csrfProtection(request);
	if (csrfResponse) {
		return csrfResponse;
	}

	try {
		// Force production environment for security
		const environment = "production";
		log("info", "Enforcing production environment for database seeding");

		// Generate unique job ID
		const jobId = `seed_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
		log("info", "Generated job ID", { jobId });

		// Parse request body to get email and season configuration
		const requestBody = await request.json();
		const emailConfig = requestBody.emailConfig || {
			emailAddress: process.env.SMTP_TO_EMAIL || appConfig.contact,
			sendEmailAtStart: true,
			sendEmailAtCompletion: true,
		};
		const seasonConfig = {
			currentSeason: null,
			useSeasonOverride: false,
			fullRebuild: true,
			blueGreenCutover: true,
			...(requestBody.seasonConfig || {}),
		};
		const debug =
			requestBody.debug === true ||
			requestBody.debug === "true" ||
			seasonConfig.debug === true ||
			seasonConfig.debug === "true";
		const postRunRecycle =
			requestBody.postRunRecycle === true ||
			requestBody.postRunRecycle === "true";

		logRequest("Seed request received", {
			hasEmailConfig: !!emailConfig,
			hasSeasonConfig: !!seasonConfig,
			debugEnabled: debug,
			postRunRecycle,
		});

		// Trigger Heroku seeding service (fire-and-forget)
		log("info", "Starting Heroku seeding service");
		if (!process.env.SEED_API_KEY) {
			logError("SEED_API_KEY not configured", new Error("Missing API key"));
			return NextResponse.json({ error: "Server configuration error", message: "API key not configured" }, { status: 500 });
		}

		// Wait for Heroku response to capture SMTP errors (with timeout)
		let smtpError = null;
		try {
			const herokuResponse = await fetchSeeder("seed", {
				method: "POST",
				body: JSON.stringify({
					environment,
					jobId,
					emailConfig,
					seasonConfig: { ...seasonConfig, debug },
					debug,
					postRunRecycle,
					triggerSource: "admin",
				}),
			});

			if (herokuResponse.ok) {
				const herokuData = await herokuResponse.json();
				if (herokuData.smtpError) {
					smtpError = herokuData.smtpError;
					log("warn", "SMTP error detected", { error: smtpError });
				} else {
					log("info", "Heroku seeding service started successfully");
				}
			} else {
				const herokuStatus = herokuResponse.status;
				const rawBody = await herokuResponse.text().catch(() => "");
				let herokuBody: unknown = rawBody;
				try {
					herokuBody = rawBody ? JSON.parse(rawBody) : null;
				} catch {
					herokuBody = rawBody || null;
				}
				log("warn", "Heroku seeding request rejected", { herokuStatus });

				const keyHint =
					herokuStatus === 401
						? "Heroku rejected the API key (401). Set SEED_API_KEY on this deployment to exactly match SEED_API_KEY on the Heroku database app - same characters and length. Heroku logs say \"Invalid API key length\" when the keys differ."
						: `Heroku returned HTTP ${herokuStatus}.`;

				return NextResponse.json(
					{
						success: false,
						error: "Heroku seeding request failed",
						message: keyHint,
						hint: keyHint,
						reason: `Heroku HTTP ${herokuStatus}`,
						herokuStatus,
						herokuBody,
						jobId,
						timestamp: new Date().toISOString(),
						status: "failed",
					},
					{ status: 502 },
				);
			}
		} catch (herokuError: any) {
			// If timeout or network error, continue anyway (seeding may still start)
			if (herokuError.name === 'AbortError' || herokuError.name === 'TimeoutError') {
				log("warn", "Request timeout - seeding may still have started");
			} else {
				logError("Failed to start Heroku seeding service", herokuError);
				return NextResponse.json(
					{
						success: false,
						error: "Heroku seeding request failed",
						message: "The seeding service could not be reached, so no run was started.",
						jobId,
						timestamp: new Date().toISOString(),
						status: "failed",
					},
					{ status: 502 },
				);
			}
		}

		// Return response with SMTP error if present
		log("info", "Returning seed response");
		return NextResponse.json({
			success: true,
			message: "Database seeding started on Heroku",
			environment,
			jobId,
			timestamp: new Date().toISOString(),
			status: "started",
			note: "Seeding is running on Heroku. Check email for completion notification.",
			smtpError: smtpError || null, // Include SMTP error if any
		});
	} catch (error) {
		logError("Main execution error in trigger-seed", error);

		// Sanitize error for production
		const sanitized = sanitizeError(error, process.env.NODE_ENV === "production");

		return NextResponse.json(
			{
				error: "Failed to start database seeding",
				message: sanitized.message,
				timestamp: new Date().toISOString(),
			},
			{ status: 500 },
		);
	}
}

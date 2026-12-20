import { markDeviceUpToDate, markUpdateApplied } from "@/lib/features/appVersionGate";
import { findReleaseEntry, getReleaseEntry, normaliseVersion } from "@/lib/utils/releaseNotes";

// NOTE: This service is still actively used by the UpdateToast component on the main page (app/page.tsx)
// for automatic update notifications. Only the manual "Check for Updates" section on the Settings page
// has been disabled. The checkForUpdates() method is still called by UpdateToast component.

export interface UpdateInfo {
	isUpdateAvailable: boolean;
	version?: string;
	releaseNotes?: string;
}

type ReleaseInfo = { version?: string; releaseNotes?: string };

/** sessionStorage key written before reload; consumed once on next load for toast feedback. */
export const PWA_UPDATE_RESULT_KEY = "dorkinians-pwa-update-result";

export type PwaUpdateActivateResult = "success" | "no-waiting" | "error";

export type PwaUpdateResultToast = "success" | "error";

/** Read and clear the post-reload update toast flag (if any). */
export function consumePwaUpdateResultToast(): PwaUpdateResultToast | null {
	if (typeof window === "undefined") return null;
	try {
		const value = sessionStorage.getItem(PWA_UPDATE_RESULT_KEY);
		if (value === "success" || value === "error") {
			sessionStorage.removeItem(PWA_UPDATE_RESULT_KEY);
			return value;
		}
	} catch {
		// ignore storage errors
	}
	return null;
}

class PWAUpdateService {
	private updateAvailable = false;
	private updateCallback?: (updateInfo: UpdateInfo) => void;
	private releaseInfoPromise: Promise<ReleaseInfo> | null = null;

	constructor() {
		this.initializeUpdateListener();
	}

	private initializeUpdateListener() {
		// Only run on client side
		if (typeof window === "undefined") return;

		// Listen for service worker updates
		if ("serviceWorker" in navigator) {
			// Check for waiting service worker on initialization
			navigator.serviceWorker.getRegistration().then((registration) => {
				if (!registration) return;
				
				try {
					if (registration.waiting) {
						this.updateAvailable = true;
						this.notifyUpdateAvailable();
					}

					// Listen for new service worker installations
					registration.addEventListener("updatefound", () => {
						try {
							const newWorker = registration.installing;
							if (newWorker) {
								newWorker.addEventListener("statechange", () => {
									try {
										if (newWorker.state === "installed" && navigator.serviceWorker?.controller) {
											// New service worker is waiting
											this.updateAvailable = true;
											this.notifyUpdateAvailable();
										}
									} catch (error) {
										console.error("[PWAUpdateService] Error in statechange handler:", error);
									}
								});
							}
						} catch (error) {
							console.error("[PWAUpdateService] Error in updatefound handler:", error);
						}
					});
				} catch (error) {
					console.error("[PWAUpdateService] Error initializing update listener:", error);
				}
			}).catch((error) => {
				console.error("[PWAUpdateService] Error getting service worker registration:", error);
			});

			// Check for updates on page load
			this.checkForUpdates();
		}
	}

	/**
	 * Version and bundled release notes (lib/config-and-release/releaseNotes.ts) of the build the server is now
	 * running, i.e. the one the waiting service worker belongs to. Deployments from before the notes moved
	 * into the repo answer with the version only.
	 */
	private async fetchNextAppRelease(): Promise<{ version: string; releaseNotes?: string } | null> {
		try {
			const res = await fetch(`/api/app-version?_=${Date.now()}`, { cache: "no-store" });
			if (!res.ok) return null;
			const data = (await res.json()) as { version?: unknown; releaseNotes?: unknown };
			if (typeof data?.version !== "string" || !data.version.trim()) return null;
			const notes = typeof data.releaseNotes === "string" ? data.releaseNotes.trim() : "";
			return { version: normaliseVersion(data.version), releaseNotes: notes || undefined };
		} catch (error) {
			console.error("[PWAUpdateService] Error fetching next app version:", error);
			return null;
		}
	}

	private async fetchSiteDetailRelease(): Promise<{ versionNumber: string; releaseText: string } | null> {
		try {
			// fresh=1 skips the 5-minute public cache so details edited alongside a release show straight away.
			const res = await fetch("/api/site-details?fresh=1", { cache: "no-store" });
			if (!res.ok) return null;
			const data = (await res.json()) as { versionNumber?: unknown; versionReleaseDetails?: unknown };
			const rawVersion = data?.versionNumber;
			return {
				versionNumber: normaliseVersion(
					typeof rawVersion === "string" || typeof rawVersion === "number" ? String(rawVersion) : "",
				),
				releaseText: typeof data?.versionReleaseDetails === "string" ? data.versionReleaseDetails : "",
			};
		} catch (error) {
			console.error("[PWAUpdateService] Error fetching release details from site details:", error);
			return null;
		}
	}

	/**
	 * The waiting release's version and notes.
	 * - Both come from /api/app-version: the new deployment answers with its own package.json version and
	 *   that version's entry in its bundled lib/config-and-release/releaseNotes.ts.
	 * - Legacy fallback, for a deployment without bundled notes: the entry for that version in
	 *   SiteDetail.versionReleaseDetails. No entry for that version means no notes, rather than another
	 *   version's text. If the version endpoint can't be reached, falls back to SiteDetail.versionNumber and
	 *   its entry (or the newest entry).
	 * Fetched only once an update is detected; memoised per page session unless incomplete.
	 */
	private fetchReleaseInfo(): Promise<ReleaseInfo> {
		if (!this.releaseInfoPromise) {
			const promise = (async () => {
				const next = await this.fetchNextAppRelease();
				if (next?.releaseNotes) return { version: next.version, releaseNotes: next.releaseNotes };
				const nextVersion = next?.version ?? null;
				const site = await this.fetchSiteDetailRelease();
				if (!nextVersion || !site) this.releaseInfoPromise = null; // retry next time
				if (nextVersion) {
					const entry = site ? findReleaseEntry(site.releaseText, nextVersion) : null;
					return { version: nextVersion, releaseNotes: entry?.details || undefined };
				}
				if (!site) return {};
				const entry = getReleaseEntry(site.releaseText, site.versionNumber);
				if (entry) return { version: normaliseVersion(entry.version), releaseNotes: entry.details || undefined };
				// No "vX.Y.Z - " lines: treat the whole field as this release's notes.
				return { version: site.versionNumber || undefined, releaseNotes: site.releaseText.trim() || undefined };
			})();
			this.releaseInfoPromise = promise;
			return promise;
		}
		return this.releaseInfoPromise;
	}

	/**
	 * Fill in the waiting release's version and notes. The version this bundle was built with is the
	 * current one, not the waiting one, so it is never shown; with nothing known the toast omits it.
	 */
	private async withReleaseInfo(info: UpdateInfo): Promise<UpdateInfo> {
		if (!info.isUpdateAvailable) return info;
		const release = await this.fetchReleaseInfo();
		return { ...info, version: release.version, releaseNotes: release.releaseNotes };
	}

	// NOTE: This method is still used by UpdateToast component on the main page for automatic update detection
	// The manual "Check for Updates" button on Settings page has been disabled, but this method remains active
	public checkForUpdates(): Promise<UpdateInfo> {
		return this.detectUpdate().then((info) => {
			// Nothing waiting: this device is on the build it is running, so version-gated features can show.
			if (!info.isUpdateAvailable) markDeviceUpToDate();
			return this.withReleaseInfo(info);
		});
	}

	private detectUpdate(): Promise<UpdateInfo> {
		return new Promise((resolve) => {
			// Only run on client side
			if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
				resolve({ isUpdateAvailable: false });
				return;
			}

			navigator.serviceWorker.getRegistration().then((registration) => {
				if (!registration) {
					resolve({ isUpdateAvailable: false });
					return;
				}

				try {
					// First, check if there's already a waiting service worker (from previous update)
					// This is the primary check - we want to detect updates that are already waiting
					if (registration.waiting) {
						this.updateAvailable = true;
						resolve({
							isUpdateAvailable: true,
						});
						return;
					}

					// Track if we've already resolved to avoid multiple resolutions
					let resolved = false;
					let updateCheckTimeout: ReturnType<typeof setTimeout> | null = null;
					let updateFoundHandler: (() => void) | null = null;
					
					const resolveOnce = (info: UpdateInfo) => {
						if (!resolved) {
							resolved = true;
							// Clean up listeners and timeouts
							if (updateCheckTimeout) {
								clearTimeout(updateCheckTimeout);
								updateCheckTimeout = null;
							}
							if (updateFoundHandler) {
								registration.removeEventListener("updatefound", updateFoundHandler);
								updateFoundHandler = null;
							}
							resolve(info);
						}
					};

					// Check for installing worker and wait for it to become waiting
					if (registration.installing) {
						const installingWorker = registration.installing;
					
						const stateChangeHandler = () => {
							try {
								if (installingWorker?.state === "installed" && navigator.serviceWorker?.controller) {
									// Worker is now waiting
									this.updateAvailable = true;
									resolveOnce({
										isUpdateAvailable: true,
									});
								} else if (installingWorker?.state === "activated") {
									// Worker activated immediately (no update needed)
									if (!resolved) {
										// Continue with update check
									}
								}
							} catch (error) {
								console.error("[PWAUpdateService] Error in stateChangeHandler:", error);
							}
						};

						if (installingWorker) {
							installingWorker.addEventListener("statechange", stateChangeHandler);
						}
						
						// Also check current state in case it's already installed
						if (installingWorker?.state === "installed" && navigator.serviceWorker?.controller) {
							this.updateAvailable = true;
							resolveOnce({
								isUpdateAvailable: true,
							});
							return;
						}
					}

					// Only trigger a new update check if there's no waiting or installing worker
					// This prevents automatic activation when user just wants to check for existing updates
					// Note: registration.update() will check for new service worker versions but won't
					// activate them automatically (skipWaiting: false in app/sw.ts)
					
					// Set up updatefound listener BEFORE calling registration.update()
					// This ensures we catch the event when a new service worker is found
					updateFoundHandler = () => {
						try {
							const installingWorker = registration.installing;
							if (!installingWorker) {
								if (!resolved) {
									resolveOnce({ isUpdateAvailable: false });
								}
								return;
							}

							// Wait for the installing worker to reach "installed" state
							const stateChangeHandler = () => {
								try {
									if (installingWorker?.state === "installed" && navigator.serviceWorker?.controller) {
										// Worker is now waiting - update available!
										this.updateAvailable = true;
										resolveOnce({
											isUpdateAvailable: true,
										});
									} else if (installingWorker?.state === "activated") {
										// Worker activated immediately (no update needed, or first install)
										if (!resolved) {
											resolveOnce({ isUpdateAvailable: false });
										}
									}
								} catch (error) {
									console.error("[PWAUpdateService] Error in stateChangeHandler:", error);
								}
							};

							// Check current state in case it's already installed
							if (installingWorker.state === "installed" && navigator.serviceWorker?.controller) {
								this.updateAvailable = true;
								resolveOnce({
									isUpdateAvailable: true,
								});
								return;
							}

							// Listen for state changes
							installingWorker.addEventListener("statechange", stateChangeHandler);

							// Also poll periodically as a fallback (in case statechange doesn't fire)
							let checkCount = 0;
							const maxChecks = 20; // Check up to 20 times (10 seconds total)
							const checkInterval = setInterval(() => {
								try {
									checkCount++;
									
									if (registration.waiting) {
										clearInterval(checkInterval);
										this.updateAvailable = true;
										resolveOnce({
											isUpdateAvailable: true,
										});
									} else if (installingWorker?.state === "installed" && navigator.serviceWorker?.controller) {
										clearInterval(checkInterval);
										this.updateAvailable = true;
										resolveOnce({
											isUpdateAvailable: true,
										});
									} else if (installingWorker?.state === "activated" || checkCount >= maxChecks) {
										clearInterval(checkInterval);
										if (!resolved) {
											resolveOnce({ isUpdateAvailable: false });
										}
									}
								} catch (error) {
									console.error("[PWAUpdateService] Error in checkInterval:", error);
									clearInterval(checkInterval);
									if (!resolved) {
										resolveOnce({ isUpdateAvailable: false });
									}
								}
							}, 500);
						} catch (error) {
							console.error("[PWAUpdateService] Error in updatefound handler:", error);
							if (!resolved) {
								resolveOnce({ isUpdateAvailable: false });
							}
						}
					};

					// Add the listener BEFORE calling update()
					registration.addEventListener("updatefound", updateFoundHandler);

					// Force a fresh fetch of the service worker file to bypass browser cache
					// This ensures we detect updates even if the browser has cached the SW file
					const swUrl = new URL("/sw.js", window.location.origin);
					swUrl.searchParams.set("_", Date.now().toString()); // Cache-busting parameter
					
					// Fetch the service worker file directly to force a fresh check
					fetch(swUrl.toString(), { cache: "no-store" })
						.catch(() => {
							// Ignore fetch errors - registration.update() will still work
						})
						.finally(() => {
							// After fetching, trigger the update check
							registration.update().catch((error) => {
								console.error("[PWAUpdateService] Error in registration.update():", error);
								// Remove listener on error
								if (updateFoundHandler) {
									registration.removeEventListener("updatefound", updateFoundHandler);
								}
								if (!resolved) {
									resolveOnce({ isUpdateAvailable: false });
								}
							});
						});

					// Set a timeout to resolve if no update is found within reasonable time
					// This handles the case where registration.update() completes but no updatefound event fires
					updateCheckTimeout = setTimeout(() => {
						try {
							// Check if a waiting worker appeared
							if (registration.waiting) {
								this.updateAvailable = true;
								resolveOnce({
									isUpdateAvailable: true,
								});
							} else if (!resolved) {
								// No update found - remove listener and resolve
								if (updateFoundHandler) {
									registration.removeEventListener("updatefound", updateFoundHandler);
								}
								resolveOnce({ isUpdateAvailable: false });
							}
						} catch (error) {
							console.error("[PWAUpdateService] Error in update check timeout:", error);
							if (updateFoundHandler) {
								registration.removeEventListener("updatefound", updateFoundHandler);
							}
							if (!resolved) {
								resolveOnce({ isUpdateAvailable: false });
							}
						}
					}, 10000); // 10 second timeout for update check
				} catch (error) {
					console.error("[PWAUpdateService] Error in update check:", error);
					resolve({ isUpdateAvailable: false });
				}
			}).catch((error) => {
				console.error("[PWAUpdateService] Error getting service worker registration:", error);
				resolve({ isUpdateAvailable: false });
			});
		});
	}

	public onUpdateAvailable(callback: (updateInfo: UpdateInfo) => void) {
		this.updateCallback = callback;
	}

	private notifyUpdateAvailable() {
		if (!this.updateCallback) return;
		void this.withReleaseInfo({ isUpdateAvailable: true }).then((info) => {
			this.updateCallback?.(info);
		});
	}

	public dismissUpdate() {
		this.updateAvailable = false;
	}

	/**
	 * Activate the waiting service worker, then reload once it takes control.
	 * Reloading immediately after SKIP_WAITING races activation and leaves the
	 * update banner showing again after refresh.
	 */
	public async activateUpdate(): Promise<PwaUpdateActivateResult> {
		if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
			return "error";
		}

		try {
			const registration = await navigator.serviceWorker.getRegistration();
			const waiting = registration?.waiting;
			if (!waiting) {
				return "no-waiting";
			}

			return await new Promise<PwaUpdateActivateResult>((resolve) => {
				let settled = false;
				const finish = (result: PwaUpdateActivateResult) => {
					if (settled) return;
					settled = true;
					navigator.serviceWorker?.removeEventListener?.("controllerchange", onControllerChange);
					window.clearTimeout(timeoutId);
					resolve(result);
				};

				const onControllerChange = () => {
					try {
						this.setLastUpdateDate(new Date());
						markUpdateApplied();
						sessionStorage.setItem(PWA_UPDATE_RESULT_KEY, "success");
					} catch (error) {
						console.error("[PWAUpdateService] Error persisting update success flag:", error);
					}
					finish("success");
					window.location.reload();
				};

				navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

				const timeoutId = window.setTimeout(() => {
					try {
						sessionStorage.setItem(PWA_UPDATE_RESULT_KEY, "error");
					} catch {
						// ignore
					}
					finish("error");
				}, 10000);

				try {
					waiting.postMessage({ type: "SKIP_WAITING" });
				} catch (error) {
					console.error("[PWAUpdateService] Error posting SKIP_WAITING:", error);
					finish("error");
				}
			});
		} catch (error) {
			console.error("[PWAUpdateService] Error activating update:", error);
			return "error";
		}
	}

	// NOTE: This method was only used by the manual "Check for Updates" section on Settings page (now disabled)
	// It's kept here for potential future re-enablement. Currently not called by any active code.
	public getLastUpdateDate(): Date | null {
		// Only run on client side
		if (typeof window === "undefined") {
			return null;
		}

		try {
			const dateString = localStorage.getItem("dorkinians-last-update-date");
			if (!dateString) {
				return null;
			}
			return new Date(dateString);
		} catch (error) {
			console.error("[PWAUpdateService] Error getting last update date:", error);
			return null;
		}
	}

	// NOTE: This method was only used by the manual "Check for Updates" section on Settings page (now disabled)
	// It's kept here for potential future re-enablement. Currently only called internally by activateUpdate().
	private setLastUpdateDate(date: Date): void {
		// Only run on client side
		if (typeof window === "undefined") {
			return;
		}

		try {
			localStorage.setItem("dorkinians-last-update-date", date.toISOString());
		} catch (error) {
			console.error("[PWAUpdateService] Error setting last update date:", error);
		}
	}
}

export const pwaUpdateService = new PWAUpdateService();

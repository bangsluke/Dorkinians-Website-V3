// Unit tests for pwaUpdateService with jest.resetModules and synthetic window/navigator/serviceWorker globals.
// Mocks fetch and service worker registration shapes only-no real SW lifecycle or network. Each test re-imports the module after env setup.
// Isolated globals per test; ordering matters because module state is reloaded when imports run.

describe("Unit - pwaUpdateService", () => {
	beforeEach(() => {
		jest.resetModules();
		(global as any).fetch = jest.fn(() => Promise.resolve({ ok: true }));
	});

	test("checkForUpdates returns false when serviceWorker is unavailable", async () => {
		Object.defineProperty(global, "window", {
			value: { location: { origin: "http://localhost:3000", reload: jest.fn() } },
			configurable: true,
		});
		Object.defineProperty(global, "navigator", {
			value: {},
			configurable: true,
		});

		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		const result = await pwaUpdateService.checkForUpdates();
		expect(result.isUpdateAvailable).toBe(false);
	});

	test("checkForUpdates detects waiting worker as available update", async () => {
		const registration: any = {
			waiting: { postMessage: jest.fn() },
			installing: null,
			update: jest.fn(async () => undefined),
			addEventListener: jest.fn(),
			removeEventListener: jest.fn(),
		};

		Object.defineProperty(global, "window", {
			value: { location: { origin: "http://localhost:3000", reload: jest.fn() } },
			configurable: true,
		});
		Object.defineProperty(global, "navigator", {
			value: {
				serviceWorker: {
					getRegistration: jest.fn(async () => registration),
					controller: {},
					addEventListener: jest.fn(),
					removeEventListener: jest.fn(),
				},
			},
			configurable: true,
		});

		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		const result = await pwaUpdateService.checkForUpdates();
		expect(result.isUpdateAvailable).toBe(true);
		// Default fetch mock has no json(), so there are no release notes and no hard-coded fallback.
		expect(result.releaseNotes).toBeUndefined();
	});

	/** A waiting worker plus fetch answering /api/app-version and /api/site-details (null = that endpoint fails). */
	function setUpWaitingUpdate(appVersion: string | null, siteDetails: Record<string, unknown> | null, bundledNotes?: string) {
		(global as any).fetch = jest.fn((url: string) => {
			const u = String(url);
			if (u.startsWith("/api/app-version")) {
				return Promise.resolve(appVersion ? { ok: true, json: async () => ({ version: appVersion, releaseNotes: bundledNotes ?? null }) } : { ok: false });
			}
			if (u.startsWith("/api/site-details")) {
				return Promise.resolve(siteDetails ? { ok: true, json: async () => siteDetails } : { ok: false });
			}
			return Promise.resolve({ ok: true });
		});
		const registration: any = {
			waiting: { postMessage: jest.fn() },
			installing: null,
			update: jest.fn(async () => undefined),
			addEventListener: jest.fn(),
			removeEventListener: jest.fn(),
		};
		Object.defineProperty(global, "window", {
			value: { location: { origin: "http://localhost:3000", reload: jest.fn() } },
			configurable: true,
		});
		Object.defineProperty(global, "navigator", {
			value: {
				serviceWorker: {
					getRegistration: jest.fn(async () => registration),
					controller: {},
					addEventListener: jest.fn(),
					removeEventListener: jest.fn(),
				},
			},
			configurable: true,
		});
	}

	const CHANGELOG = "v3.7.0 - Fixture previews\nv3.6.0 - Player images being added\nv3.5.0 - Speed improvements";

	test("checkForUpdates shows the new build's version with its changelog entry", async () => {
		// SiteDetail.versionNumber not bumped yet: the deployed build's own version still wins.
		setUpWaitingUpdate("3.7.0", { versionNumber: "v3.6.0", versionReleaseDetails: CHANGELOG });
		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		const result = await pwaUpdateService.checkForUpdates();
		expect(result.isUpdateAvailable).toBe(true);
		expect(result.version).toBe("3.7.0");
		expect(result.releaseNotes).toBe("Fixture previews");
		expect((global as any).fetch).toHaveBeenCalledWith("/api/site-details?fresh=1", { cache: "no-store" });
	});

	test("checkForUpdates uses the notes bundled with the new build without asking SiteDetail", async () => {
		setUpWaitingUpdate("3.7.0", { versionNumber: "v3.6.0", versionReleaseDetails: CHANGELOG }, "Notes from the repo");
		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		const result = await pwaUpdateService.checkForUpdates();
		expect(result.version).toBe("3.7.0");
		expect(result.releaseNotes).toBe("Notes from the repo");
		expect((global as any).fetch).not.toHaveBeenCalledWith("/api/site-details?fresh=1", { cache: "no-store" });
	});

	test("checkForUpdates omits notes when the changelog has no entry for the new version", async () => {
		setUpWaitingUpdate("3.8.0", { versionNumber: "v3.7.0", versionReleaseDetails: CHANGELOG });
		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		const result = await pwaUpdateService.checkForUpdates();
		expect(result.version).toBe("3.8.0");
		expect(result.releaseNotes).toBeUndefined();
	});

	test("checkForUpdates falls back to SiteDetail when the version endpoint fails", async () => {
		setUpWaitingUpdate(null, { versionNumber: "v3.6.0", versionReleaseDetails: CHANGELOG });
		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		const result = await pwaUpdateService.checkForUpdates();
		expect(result.version).toBe("3.6.0");
		expect(result.releaseNotes).toBe("Player images being added");
	});

	test("activateUpdate waits for controllerchange before reload and returns success", async () => {
		jest.useFakeTimers();
		const postMessage = jest.fn();
		const reload = jest.fn();
		const setItem = jest.fn();
		let controllerChangeHandler: (() => void) | null = null;

		const registration: any = {
			waiting: { postMessage },
			installing: null,
			addEventListener: jest.fn(),
			removeEventListener: jest.fn(),
			update: jest.fn(async () => undefined),
		};
		Object.defineProperty(global, "window", {
			value: {
				location: { origin: "http://localhost:3000", reload },
				setTimeout: (fn: () => void, ms?: number) => global.setTimeout(fn, ms) as unknown as number,
				clearTimeout: (id: ReturnType<typeof setTimeout>) => global.clearTimeout(id),
			},
			configurable: true,
		});
		Object.defineProperty(global, "navigator", {
			value: {
				serviceWorker: {
					getRegistration: jest.fn(async () => registration),
					controller: {},
					addEventListener: jest.fn((event: string, handler: () => void) => {
						if (event === "controllerchange") controllerChangeHandler = handler;
					}),
					removeEventListener: jest.fn(),
				},
			},
			configurable: true,
		});
		Object.defineProperty(global, "localStorage", {
			value: { getItem: jest.fn(), setItem: jest.fn() },
			configurable: true,
		});
		Object.defineProperty(global, "sessionStorage", {
			value: { getItem: jest.fn(), setItem, removeItem: jest.fn() },
			configurable: true,
		});

		const { pwaUpdateService, PWA_UPDATE_RESULT_KEY } = await import("@/lib/services/pwaUpdateService");
		const activatePromise = pwaUpdateService.activateUpdate();
		await Promise.resolve();
		await Promise.resolve();

		expect(postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
		expect(reload).not.toHaveBeenCalled();
		expect(controllerChangeHandler).toBeTruthy();
		controllerChangeHandler!();

		await expect(activatePromise).resolves.toBe("success");
		expect(setItem).toHaveBeenCalledWith(PWA_UPDATE_RESULT_KEY, "success");
		expect(reload).toHaveBeenCalled();
		jest.useRealTimers();
	});

	test("activateUpdate returns no-waiting when no waiting worker", async () => {
		Object.defineProperty(global, "window", {
			value: { location: { origin: "http://localhost:3000", reload: jest.fn() } },
			configurable: true,
		});
		Object.defineProperty(global, "navigator", {
			value: {
				serviceWorker: {
					getRegistration: jest.fn(async () => ({ waiting: null })),
					addEventListener: jest.fn(),
					removeEventListener: jest.fn(),
				},
			},
			configurable: true,
		});

		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		await expect(pwaUpdateService.activateUpdate()).resolves.toBe("no-waiting");
	});

	test("consumePwaUpdateResultToast reads and clears the flag", async () => {
		const store: Record<string, string> = { "dorkinians-pwa-update-result": "success" };
		Object.defineProperty(global, "window", {
			value: {},
			configurable: true,
		});
		Object.defineProperty(global, "sessionStorage", {
			value: {
				getItem: (k: string) => store[k] ?? null,
				removeItem: (k: string) => {
					delete store[k];
				},
				setItem: (k: string, v: string) => {
					store[k] = v;
				},
			},
			configurable: true,
		});
		Object.defineProperty(global, "navigator", {
			value: {},
			configurable: true,
		});

		const { consumePwaUpdateResultToast } = await import("@/lib/services/pwaUpdateService");
		expect(consumePwaUpdateResultToast()).toBe("success");
		expect(consumePwaUpdateResultToast()).toBe(null);
	});
});

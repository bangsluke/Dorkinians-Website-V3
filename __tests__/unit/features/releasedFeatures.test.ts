import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	compareAppVersions,
	FEATURE_GATE_BASELINE_VERSION,
	isValidAppVersion,
	RELEASED_FEATURES,
} from "@/lib/features/releasedFeatures";

const packageVersion = (JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as { version: string }).version;

describe("RELEASED_FEATURES registry", () => {
	test.each(Object.entries(RELEASED_FEATURES))("%s has a valid x.y.z version", (_key, version) => {
		expect(isValidAppVersion(version)).toBe(true);
	});

	test.each(Object.entries(RELEASED_FEATURES))(
		"%s is not newer than package.json (bump package.json when adding a feature)",
		(key, version) => {
			if (compareAppVersions(version, packageVersion) > 0) {
				throw new Error(`Feature "${key}" needs v${version} but package.json is v${packageVersion}: bump package.json.`);
			}
		},
	);

	test.each(Object.entries(RELEASED_FEATURES))("%s is newer than the baseline so it waits for an update", (_key, version) => {
		expect(compareAppVersions(version, FEATURE_GATE_BASELINE_VERSION)).toBe(1);
	});
});

describe("compareAppVersions", () => {
	test("compares numerically, ignoring a leading v and missing parts", () => {
		expect(compareAppVersions("3.10.0", "3.9.0")).toBe(1);
		expect(compareAppVersions("v3.7", "3.7.0")).toBe(0);
		expect(compareAppVersions("3.6.9", "3.7.0")).toBe(-1);
	});
});

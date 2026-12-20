#!/usr/bin/env node
/**
 * Version-gated feature check (see lib/features/releasedFeatures.ts).
 *
 *   npm run check:feature-version                 # compare against origin/main (falls back to main)
 *   npm run check:feature-version -- --base develop
 *   npm run check:feature-version -- --strict     # recommendations also fail (exit 1)
 *
 * Errors (exit 1):
 *   - a registered feature's version is newer than package.json (bump package.json)
 *   - a feature new on this branch is registered at a version already on the base branch (it would show
 *     for every device at once instead of waiting for the update)
 *   - package.json's version has no entry in lib/config-and-release/releaseNotes.ts (the update toast and Settings
 *     would have no notes for it)
 * Recommendations (exit 0 unless --strict):
 *   - features added but package.json not bumped past the base branch
 *   - new UI files added without registering a version-gated feature or bumping the version
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const baseArgIndex = args.indexOf("--base");
const requestedBase = baseArgIndex >= 0 ? args[baseArgIndex + 1] : null;

const REGISTRY_PATH = "lib/features/releasedFeatures.ts";
const RELEASE_NOTES_PATH = "lib/config-and-release/releaseNotes.ts";

function git(...gitArgs) {
	try {
		return execFileSync("git", gitArgs, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
	} catch {
		return null;
	}
}

function compare(a, b) {
	const pa = a.split(".").map((n) => Number.parseInt(n, 10) || 0);
	const pb = b.split(".").map((n) => Number.parseInt(n, 10) || 0);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const d = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (d !== 0) return d < 0 ? -1 : 1;
	}
	return 0;
}

/** Suggested bump: the smallest one, a patch (3.6.0 -> 3.6.1). Minor/major bumps are a deliberate choice. */
function nextPatch(v) {
	const [major = 0, minor = 0, patch = 0] = v.split(".").map((n) => Number.parseInt(n, 10) || 0);
	return `${major}.${minor}.${patch + 1}`;
}

/** Parse `key: "x.y.z"` entries from the RELEASED_FEATURES object literal. */
function parseRegistry(source) {
	if (!source) return new Map();
	const block = source.match(/RELEASED_FEATURES\s*=\s*\{([\s\S]*?)\}\s*as const/);
	if (!block) return new Map();
	const entries = new Map();
	for (const m of block[1].matchAll(/^\s*([A-Za-z_$][\w$]*)\s*:\s*["'](\d+\.\d+\.\d+)["']/gm)) {
		entries.set(m[1], m[2]);
	}
	return entries;
}

const pkgVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
const registry = parseRegistry(readFileSync(REGISTRY_PATH, "utf8"));

const errors = [];
const recommendations = [];

/** Versions listed in RELEASE_NOTES (`version: "x.y.z"` entries). */
function parseReleaseNoteVersions(source) {
	return [...source.matchAll(/\bversion:\s*["'](\d+(?:\.\d+)*)["']/g)].map((m) => m[1]);
}

const noteVersions = parseReleaseNoteVersions(readFileSync(RELEASE_NOTES_PATH, "utf8"));
if (!noteVersions.some((v) => compare(v, pkgVersion) === 0)) {
	errors.push(
		`package.json is v${pkgVersion} but ${RELEASE_NOTES_PATH} has no entry for it. Add { version: "${pkgVersion}", notes: "..." } at the top of RELEASE_NOTES.`,
	);
}

for (const [key, version] of registry) {
	if (compare(version, pkgVersion) > 0) {
		errors.push(`Feature "${key}" is registered for v${version} but package.json is v${pkgVersion}. Bump package.json to ${version}.`);
	}
}

const base = [requestedBase, "origin/main", "main"].find((ref) => ref && git("rev-parse", "--verify", "--quiet", ref));
if (!base) {
	recommendations.push("Could not find a base branch (origin/main or main); only the package.json check ran.");
} else {
	const basePkgRaw = git("show", `${base}:package.json`);
	const baseVersion = basePkgRaw ? JSON.parse(basePkgRaw).version : "0.0.0";
	const baseRegistry = parseRegistry(git("show", `${base}:${REGISTRY_PATH}`));
	const newFeatures = [...registry.keys()].filter((k) => !baseRegistry.has(k));

	for (const key of newFeatures) {
		const version = registry.get(key);
		if (compare(version, baseVersion) <= 0) {
			errors.push(
				`New feature "${key}" is registered at v${version}, which ${base} already has (v${baseVersion}). Register it at the next version (e.g. ${nextPatch(baseVersion)}) so it waits for the update.`,
			);
		}
	}

	const bumped = compare(pkgVersion, baseVersion) > 0;
	if (newFeatures.length > 0 && !bumped) {
		recommendations.push(
			`New version-gated features (${newFeatures.join(", ")}) but package.json is still v${pkgVersion} (same as ${base}). Bump it, e.g. to ${nextPatch(baseVersion)}.`,
		);
	}

	const mergeBase = git("merge-base", base, "HEAD")?.trim();
	const addedFiles = (git("diff", "--name-only", "--diff-filter=A", mergeBase || base) ?? "")
		.split(/\r?\n/)
		.concat((git("ls-files", "--others", "--exclude-standard") ?? "").split(/\r?\n/))
		.filter((f) => /^(app|components)\/.+\.tsx$/.test(f) && !f.includes("__tests__"));
	if (addedFiles.length > 0 && newFeatures.length === 0 && !bumped) {
		recommendations.push(
			`New UI files since ${base} (${addedFiles.slice(0, 5).join(", ")}${addedFiles.length > 5 ? ", …" : ""}) with no new version-gated feature and no version bump. ` +
				`If this is a user-facing feature: bump package.json (e.g. to ${nextPatch(baseVersion)}), register it in ${REGISTRY_PATH} and gate it with useFeatureRelease().`,
		);
	}
}

for (const e of errors) console.error(`✖ ${e}`);
for (const r of recommendations) console.warn(`⚠ ${r}`);
if (errors.length === 0 && recommendations.length === 0) {
	console.log(`✔ Feature versions OK (package.json v${pkgVersion}, ${registry.size} gated feature(s), release notes present).`);
}
process.exit(errors.length > 0 || (strict && recommendations.length > 0) ? 1 : 0);

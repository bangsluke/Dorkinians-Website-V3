#!/usr/bin/env node
/**
 * Fails the build if any stats Google Sheet ID from lib/config/dataSources.js ends up in the
 * browser bundle (.next/static). Those sheets hold the raw player data, so their URLs must stay
 * server-side. Runs automatically after `npm run build` (postbuild).
 */
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();
const staticDir = join(root, ".next", "static");

if (!existsSync(staticDir)) {
	console.log("check-client-bundle-leaks: no .next/static folder, skipping");
	process.exit(0);
}

const { dataSources } = require(join(root, "lib", "config", "dataSources.js"));
const sheetIds = new Set();
for (const source of dataSources) {
	const match = typeof source.url === "string" && source.url.match(/docs\.google\.com\/spreadsheets\/d\/(?:e\/)?([\w-]{20,})/);
	if (match) sheetIds.add(match[1]);
}

const walk = (dir) =>
	readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		return statSync(full).isDirectory() ? walk(full) : [full];
	});

const leaks = [];
for (const file of walk(staticDir)) {
	if (!/\.(js|css|html|json|map|txt)$/.test(file)) continue;
	const text = readFileSync(file, "utf8");
	for (const id of sheetIds) {
		if (text.includes(id)) leaks.push(relative(root, file));
	}
}

if (leaks.length > 0) {
	console.error("❌ check-client-bundle-leaks: a stats Google Sheet URL is in the client bundle:");
	for (const file of new Set(leaks)) console.error(`   ${file}`);
	console.error("   Something imported by client code pulls in lib/config/dataSources.js. Keep it server-only.");
	process.exit(1);
}

console.log(`✅ check-client-bundle-leaks: no stats sheet IDs in .next/static (${sheetIds.size} checked)`);

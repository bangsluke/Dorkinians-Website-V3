/** @jest-environment node */
import fs from "fs";
import path from "path";

// Only the list of addresses is under test, not what the proxy does with them.
const source = fs.readFileSync(path.join(process.cwd(), "proxy.ts"), "utf8");
const matcher = source.match(/'(\/\(\(\?!api[^']+)'/)?.[1] ?? "";
const goesThroughProxy = (address: string): boolean => new RegExp(`^${matcher}$`).test(address);

const PUBLIC = path.join(process.cwd(), "public");
const pictures = fs
	.readdirSync(PUBLIC, { recursive: true, encoding: "utf8" })
	.map((file) => `/${file.split(path.sep).join("/")}`)
	.filter((file) => /\.(svg|png|jpe?g|webp|gif|avif|ico)$/i.test(file));

describe("which addresses go through proxy.ts", () => {
	test("no picture in public/ does, as each one is a billed edge function call", () => {
		expect(matcher).not.toBe("");
		expect(pictures.length).toBeGreaterThan(100);
		expect(pictures.filter(goesThroughProxy)).toEqual([]);
	});

	test.each(["/", "/settings", "/profile/Luke-Bangs", "/admin", "/admin/anything.png", "/embeds/fulltime-table.html", "/sw.js", "/iconset", "/stat-images"])(
		"%s still does",
		(address) => expect(goesThroughProxy(address)).toBe(true),
	);
});

/**
 * @jest-environment jsdom
 */
import { getPlayerPhotoUrls, photoSlugCandidates, photoSlugFromImage } from "@/lib/utils/playerPhoto";
import { resolvePlayerPhoto } from "@/lib/hooks/usePlayerPhotos";

describe("player photo lookup", () => {
	it("turns a Players sheet filename into a manifest slug", () => {
		expect(photoSlugFromImage("joe-beresford.webp")).toBe("joe-beresford");
		expect(photoSlugFromImage(" Joe-Beresford.WEBP ")).toBe("joe-beresford");
		expect(photoSlugFromImage("")).toBe("");
		expect(photoSlugFromImage(undefined)).toBe("");
	});

	it("tries the node filename first, then the name-derived slug", () => {
		expect(photoSlugCandidates("Brad Gallagher-Cannon", "brad-cannon.webp")).toEqual(["brad-cannon", "brad-gallagher-cannon"]);
		expect(photoSlugCandidates("Joe Beresford", "joe-beresford.webp")).toEqual(["joe-beresford"]);
		expect(photoSlugCandidates("Joe Beresford", undefined)).toEqual(["joe-beresford"]);
	});

	const manifest = {
		"brad-cannon": { v: "abc123" },
		"george-oflynn": { v: "def456", credit: "Simon Roe" },
	};

	it("uses the filename stored on the Player node", () => {
		const state = resolvePlayerPhoto({ manifest, images: { "Brad Gallagher-Cannon": "brad-cannon.webp" } }, "Brad Gallagher-Cannon");
		expect(state).toEqual({ status: "ready", slug: "brad-cannon", entry: { v: "abc123" } });
	});

	it("falls back to the name slug when the sheet value keeps an apostrophe the Assets script strips", () => {
		const state = resolvePlayerPhoto({ manifest, images: { "George O'Flynn": "george-o'flynn.webp" } }, "George O'Flynn");
		expect(state).toMatchObject({ status: "ready", slug: "george-oflynn" });
	});

	it("shows nothing when the manifest has no matching photo", () => {
		expect(resolvePlayerPhoto({ manifest, images: { "Joe Beresford": "joe-beresford.webp" } }, "Joe Beresford")).toEqual({ status: "none" });
		expect(resolvePlayerPhoto({ manifest, images: {} }, null)).toEqual({ status: "none" });
	});

	it("builds Assets site URLs from the slug, versioned by the manifest hash", () => {
		const urls = getPlayerPhotoUrls("joe-beresford", { v: "abc123" }, 100);
		expect(urls.full).toBe("https://bangsluke-assets.netlify.app/images/dorkinians-players/joe-beresford.webp?v=abc123");
		expect(urls.thumb).toContain("/.netlify/images?url=");
		expect(decodeURIComponent(urls.thumb)).toContain("/images/dorkinians-players/joe-beresford.webp?v=abc123");
		expect(urls.thumb).toContain("&w=200&h=200");
	});
});

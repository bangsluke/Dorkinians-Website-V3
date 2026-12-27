import { featureFlags } from "@/config-and-release/config";
import { getActiveInfoPopup } from "@/lib/infoPopup/activeInfoPopup";

const describeIfWrapped = featureFlags.seasonWrapped ? describe : describe.skip;

describeIfWrapped("getActiveInfoPopup (Wrapped Now Live)", () => {
	test("December announces Calendar Wrapped, linking to the selected player's Wrapped", () => {
		expect(getActiveInfoPopup(new Date(2026, 11, 18), { playerName: "Luke Bangs" })).toEqual({
			id: "wrapped-calendar-2026",
			title: "2026 Wrapped Now Live",
			message: "Visit your player profile to view or",
			ticketLabel: "2026",
			link: { href: expect.stringContaining("?year=2026"), label: "click here" },
		});
	});

	test("with no player selected there is no link", () => {
		const popup = getActiveInfoPopup(new Date(2026, 4, 1));
		expect(popup?.title).toBe("Season 2025/26 Wrapped Now Live");
		expect(popup?.message).toBe("Visit your player profile to view");
		expect(popup?.link).toBeUndefined();
	});

	test("nothing to announce outside the Wrapped months", () => {
		expect(getActiveInfoPopup(new Date(2026, 9, 15), { playerName: "Luke Bangs" })).toBeNull();
	});
});

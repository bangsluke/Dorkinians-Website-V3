import { featureFlags } from "@/config-and-release/config";
import { getActiveWrappedPromo } from "@/lib/wrapped/seasonWrappedPromo";
import { playerNameToWrappedSlug } from "@/lib/wrapped/slug";

/**
 * Content for the home-screen Info Pop-up (components/home/InfoPopup.tsx): a short announcement that
 * shows once per tab session, after any app update prompt has been dealt with.
 *
 * To announce something new, add a case to getActiveInfoPopup. Return null when there is nothing to show.
 */

export type InfoPopupContent = {
	/** Stable id for the announcement, e.g. "wrapped-calendar-2026". */
	id: string;
	title: string;
	message: string;
	/** Set for Wrapped: the year or season printed on the gold ticket. */
	ticketLabel?: string;
	/** Optional link shown after the message. */
	link?: { href: string; label: string };
};

export type InfoPopupContext = {
	/** The player selected on this device, if any (lets an announcement link straight to their page). */
	playerName?: string | null;
};

/** Season Wrapped (Apr–Aug) or Calendar Wrapped (December) is live. */
function wrappedNowLive(date: Date, context: InfoPopupContext): InfoPopupContent | null {
	if (!featureFlags.seasonWrapped) return null;
	const promo = getActiveWrappedPromo(date);
	if (!promo) return null;
	const slug = context.playerName?.trim() ? playerNameToWrappedSlug(context.playerName.trim()) : "";
	const title = promo.period === "calendar" ? `${promo.label} Wrapped Now Live` : `Season ${promo.label} Wrapped Now Live`;
	return {
		id: `wrapped-${promo.period}-${promo.label}`,
		title,
		ticketLabel: promo.label,
		message: slug ? "Visit your player profile to view or" : "Visit your player profile to view",
		link: slug ? { href: `/wrapped/${slug}?${promo.query}`, label: "click here" } : undefined,
	};
}

/** The announcement to show right now, if any. First match wins. */
export function getActiveInfoPopup(date: Date, context: InfoPopupContext = {}): InfoPopupContent | null {
	return wrappedNowLive(date, context);
}

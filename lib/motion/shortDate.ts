/** "Sat, 5 Dec 2026" as "5 Dec", for places too small for the rest. Anything without a day and a month in it is left as it is. */
export function dayAndMonth(date: string | null | undefined): string {
	const found = /(\d{1,2})\s+([A-Za-z]{3})/.exec(date ?? "");
	return found ? `${Number(found[1])} ${found[2]}` : (date ?? "").replace(/^\(?W\/C\s*|\)$/g, "");
}

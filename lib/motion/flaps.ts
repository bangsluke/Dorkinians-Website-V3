/** After a choice from a drop-down: its options fold back up like a scoreboard, and the new choice flaps down on the button. */
export function foldFlaps(option: HTMLElement): void {
	const list = option.closest<HTMLElement>("[role='listbox']");
	if (!list || typeof list.animate !== "function") return;
	const button = document.getElementById(list.getAttribute("aria-labelledby") ?? "");
	const place = list.getBoundingClientRect();
	const from = list.scrollTop;
	const picked = Array.prototype.indexOf.call(list.children, option.closest("[role='option']"));
	// Only what can be seen: some lists have hundreds of names in them.
	const showing = Array.from(list.children).flatMap((c, i) => {
		const r = c.getBoundingClientRect();
		return r.bottom > place.top && r.top < place.bottom ? [{ c, i, top: r.top - place.top }] : [];
	});
	const copy = list.cloneNode(false) as HTMLElement;
	for (const a of ["id", "role", "aria-labelledby", "tabindex", "data-testid"]) copy.removeAttribute(a);
	copy.setAttribute("aria-hidden", "true");
	copy.dataset.flapCopy = "true";
	Object.assign(copy.style, { position: "fixed", left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px`, margin: "0", overflow: "hidden", pointerEvents: "none", fontSize: getComputedStyle(list).fontSize });
	const rows = showing.map(({ c, i, top }) => {
		const row = c.cloneNode(true) as HTMLElement;
		for (const a of ["id", "role", "data-testid"]) row.removeAttribute(a);
		Object.assign(row.style, { position: "absolute", left: "0", right: "0", top: `${top}px`, transformOrigin: "50% 0" });
		if (i === picked) Object.assign(row.style, { background: "#f9ed32", color: "#111" });
		copy.append(row);
		return row;
	});

	// Wait for the list itself to go, so there are never two.
	const started = performance.now();
	const go = (): void => {
		if (list.isConnected) {
			if (performance.now() - started < 400) requestAnimationFrame(go);
			return;
		}
		document.body.append(copy);
		copy.scrollTop = from;
		rows.reverse().forEach((r, i) => r.animate([{ transform: "perspective(500px) rotateX(0deg)", opacity: 1 }, { transform: "perspective(500px) rotateX(-92deg)", opacity: 0 }], { duration: 170, delay: Math.min(i, 9) * 26, easing: "ease-in", fill: "both" }));
		copy.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 170 + Math.min(rows.length, 10) * 26, fill: "forwards" }).onfinish = () => copy.remove();
		const label = button?.querySelector<HTMLElement>("span");
		label?.animate([{ transform: "perspective(300px) rotateX(-90deg)", transformOrigin: "50% 0", opacity: 0 }, { transform: "perspective(300px) rotateX(14deg)", transformOrigin: "50% 0", opacity: 1, offset: 0.7 }, { transform: "none", transformOrigin: "50% 0" }], { duration: 340, delay: 120, easing: "ease-out", fill: "backwards" });
	};
	requestAnimationFrame(go);
}

/** Everything about how an SVG shape is painted that can come from a stylesheet. */
const PAINT = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "opacity", "visibility", "display", "font-family", "font-size", "font-weight", "font-style", "letter-spacing", "text-anchor"];

/**
 * Pictures made with html-to-image copy the shapes inside an SVG without their stylesheet, so a line with `fill: none`
 * comes out as a solid black shape. This writes the styles onto the shapes themselves. Returns a way to take them off.
 */
export function paintSvgs(root: HTMLElement): () => void {
	const shapes = Array.from(root.querySelectorAll<SVGElement>("svg *")).filter((s) => !(s instanceof HTMLElement));
	// All read before any is written, so the page is only measured once.
	const looks = shapes.map((s) => {
		const look = getComputedStyle(s);
		return PAINT.map((name) => [name, look.getPropertyValue(name)] as const).filter(([, value]) => value !== "");
	});
	const before = shapes.map((s) => s.getAttribute("style"));
	shapes.forEach((s, i) => looks[i].forEach(([name, value]) => s.style.setProperty(name, value)));
	return () =>
		shapes.forEach((s, i) => {
			const style = before[i];
			if (style === null) s.removeAttribute("style");
			else s.setAttribute("style", style);
		});
}

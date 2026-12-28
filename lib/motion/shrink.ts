/** How small and faint something `height` tall is once its page has scrolled by `scrolled`. Shrinking towards its bottom edge at this rate keeps its top edge still on screen. */
export function shrinkOf(scrolled: number, height: number): { scale: number; opacity: number } {
	const gone = height > 0 ? Math.min(1, Math.max(0, scrolled / height)) : 0;
	return { scale: 1 - gone, opacity: Math.max(0, 1 - gone * 1.1) };
}

import { create } from "zustand";

export const COMPARISON_VIEWS = ["Scorecard", "Radar"] as const;
export type ComparisonView = (typeof COMPARISON_VIEWS)[number];

/** Which side of a comparison is showing. The stats menu can ask for either one before the page is there. */
export const useComparisonView = create<{ view: ComparisonView; show: (view: ComparisonView) => void }>((set) => ({
	view: "Scorecard",
	show: (view) => set({ view }),
}));

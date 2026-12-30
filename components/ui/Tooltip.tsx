"use client";

import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { createPortal } from "react-dom";
import { growInfo, shrinkInfo } from "@/lib/motion/infoPop";
import { popTip } from "@/lib/motion/tipCount";
import { cn } from "@/lib/utils/cn";

/**
 * Canonical tooltip appearance, derived from the Form chart tooltip.
 * Exported for the rare call site that needs the raw classes rather than the component,
 * such as passing styles into a third-party renderer.
 */
export const TOOLTIP_SURFACE_CLASS =
	"rounded-lg border border-[var(--tooltip-border)] px-3 py-2 text-xs text-white shadow-lg";

export const TOOLTIP_SURFACE_STYLE: CSSProperties = {
	background: "var(--tooltip-bg)",
};

export interface TooltipSurfaceProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
	children: ReactNode;
}

/** The shared visual shell every tooltip in the app renders inside. */
export const TooltipSurface = forwardRef<HTMLDivElement, TooltipSurfaceProps>(
	function TooltipSurface({ children, className, style, ...rest }, ref) {
		const own = useRef<HTMLDivElement>(null);
		const popped = useRef<{ text: string; stop: () => void } | null>(null);
		useImperativeHandle(ref, () => own.current as HTMLDivElement);

		// Over a chart: pop up, counting, each time a different bar or point is picked. Checked after every render, as only the words say which it is.
		useLayoutEffect(() => {
			const el = own.current;
			if (!el?.parentElement?.classList.contains("recharts-tooltip-wrapper")) return;
			const text = Array.from(el.childNodes).map((n) => (n instanceof HTMLElement && n.dataset.tipCopy ? "" : n.textContent)).join("|");
			if (popped.current?.text === text) return;
			popped.current?.stop();
			popped.current = { text, stop: popTip(el) };
		});
		useLayoutEffect(
			() => () => {
				popped.current?.stop();
				popped.current = null;
			},
			[],
		);

		return (
			<div
				ref={own}
				role='tooltip'
				className={cn(TOOLTIP_SURFACE_CLASS, className)}
				style={{ ...TOOLTIP_SURFACE_STYLE, ...style }}
				{...rest}>
				{children}
			</div>
		);
	},
);

export type TooltipArrowPlacement = "above" | "below";

/**
 * Caret for portal-positioned tooltips. `placement` describes where the tooltip sits
 * relative to its trigger, so the caret points back towards it. Centred by default;
 * pass `offsetLeft` (px from the tooltip's left edge) when the trigger is not centred.
 */
export function TooltipArrow({
	placement,
	offsetLeft,
}: {
	placement: TooltipArrowPlacement;
	offsetLeft?: number;
}): React.JSX.Element {
	const isAbove = placement === "above";
	const edgeColor = isAbove ? { borderTopColor: "var(--tooltip-bg)" } : { borderBottomColor: "var(--tooltip-bg)" };
	return (
		<div
			className={cn(
				"absolute h-0 w-0 transform border-l-4 border-r-4 border-transparent",
				offsetLeft === undefined && "left-1/2 -translate-x-1/2",
				isAbove ? "top-full mt-1 border-t-4" : "bottom-full mb-1 border-b-4",
			)}
			style={
				offsetLeft === undefined
					? edgeColor
					: { ...edgeColor, left: `${offsetLeft}px`, transform: "translateX(-50%)" }
			}
		/>
	);
}

export interface ChartTooltipPayloadEntry {
	dataKey?: string | number;
	name?: string | number;
	value?: string | number;
	color?: string;
	unit?: string;
}

export interface ChartTooltipProps {
	active?: boolean;
	payload?: ChartTooltipPayloadEntry[];
	label?: string | number;
	/** Overrides the default label/rows body when a chart needs bespoke content. */
	children?: ReactNode;
	/** Formats a payload entry's value for the default body. */
	formatValue?: (entry: ChartTooltipPayloadEntry) => string;
	className?: string;
}

/**
 * Recharts `content` renderer. Handles the active/empty guard every chart repeats,
 * then renders either bespoke `children` or a generic label-plus-rows body.
 */
export function ChartTooltip({ active, payload, label, children, formatValue, className }: ChartTooltipProps): React.JSX.Element | null {
	if (!active || !payload?.length) return null;

	return (
		<TooltipSurface className={className}>
			{children ?? (
				<>
					{label !== undefined && label !== "" && <p className='mb-1 font-medium text-white/90'>{label}</p>}
					{payload.map((entry, index) => (
						<p key={`${entry.dataKey ?? entry.name ?? index}`} className='text-white/80'>
							<span style={entry.color ? { color: entry.color } : undefined}>{entry.name}:</span>{" "}
							{formatValue ? formatValue(entry) : `${entry.value ?? "-"}${entry.unit ?? ""}`}
						</p>
					))}
				</>
			)}
		</TooltipSurface>
	);
}

export type FloatingTooltipAlign = "center" | "start" | "end";
export type FloatingTooltipPlacement = "above" | "below" | "auto";

const FLOATING_TOOLTIP_MARGIN = 8;
const FLOATING_TOOLTIP_GAP = 8;

/** Viewport-aware fixed positioning for portal tooltips. */
export function computeFloatingTooltipPosition({
	triggerRect,
	tooltipWidth,
	tooltipHeight,
	align = "center",
	placement = "auto",
	margin = FLOATING_TOOLTIP_MARGIN,
	gap = FLOATING_TOOLTIP_GAP,
	viewportWidth = typeof window !== "undefined" ? window.innerWidth : 0,
	viewportHeight = typeof window !== "undefined" ? window.innerHeight : 0,
}: {
	triggerRect: DOMRect;
	tooltipWidth: number;
	tooltipHeight: number;
	align?: FloatingTooltipAlign;
	placement?: FloatingTooltipPlacement;
	margin?: number;
	gap?: number;
	viewportWidth?: number;
	viewportHeight?: number;
}): { top: number; left: number; resolvedPlacement: "above" | "below" } {
	let left: number;
	switch (align) {
		case "start":
			left = triggerRect.left;
			break;
		case "end":
			left = triggerRect.right - tooltipWidth;
			break;
		default:
			left = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
	}
	left = Math.max(margin, Math.min(left, viewportWidth - tooltipWidth - margin));

	const aboveTop = triggerRect.top - tooltipHeight - gap;
	const belowTop = triggerRect.bottom + gap;
	const spaceAbove = triggerRect.top - margin;
	const spaceBelow = viewportHeight - triggerRect.bottom - margin;
	const fitsAbove = spaceAbove >= tooltipHeight + gap;
	const fitsBelow = spaceBelow >= tooltipHeight + gap;

	let resolvedPlacement: "above" | "below";
	let top: number;

	if (placement === "below") {
		resolvedPlacement = fitsBelow || !fitsAbove ? "below" : "above";
	} else if (placement === "above") {
		resolvedPlacement = fitsAbove || !fitsBelow ? "above" : "below";
	} else {
		resolvedPlacement = fitsAbove ? "above" : "below";
	}

	top = resolvedPlacement === "above" ? aboveTop : belowTop;
	top = Math.max(margin, Math.min(top, viewportHeight - tooltipHeight - margin));

	return { top, left, resolvedPlacement };
}

function useFloatingTooltipPosition({
	visible,
	triggerRef,
	tooltipRef,
	align,
	placement,
}: {
	visible: boolean;
	triggerRef: React.RefObject<HTMLElement | null>;
	tooltipRef: React.RefObject<HTMLElement | null>;
	align: FloatingTooltipAlign;
	placement: FloatingTooltipPlacement;
}): { top: number; left: number } | null {
	const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

	const updatePosition = useCallback(() => {
		if (!triggerRef.current || typeof window === "undefined") return;

		const triggerRect = triggerRef.current.getBoundingClientRect();
		const tooltipWidth = tooltipRef.current?.offsetWidth ?? 160;
		const tooltipHeight = tooltipRef.current?.offsetHeight ?? 32;
		const next = computeFloatingTooltipPosition({
			triggerRect,
			tooltipWidth,
			tooltipHeight,
			align,
			placement,
		});
		setPosition({ top: next.top, left: next.left });
	}, [align, placement, tooltipRef, triggerRef]);

	useLayoutEffect(() => {
		if (!visible) {
			setPosition(null);
			return;
		}

		updatePosition();
		const frame = window.requestAnimationFrame(updatePosition);
		window.addEventListener("resize", updatePosition);
		window.addEventListener("scroll", updatePosition, true);
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("resize", updatePosition);
			window.removeEventListener("scroll", updatePosition, true);
		};
	}, [visible, updatePosition]);

	return position;
}

export type FloatingTooltipInteraction = "hover" | "press";

/**
 * Hover/focus (or press-toggle) trigger that renders its tooltip in a portal,
 * flipping above or below the trigger depending on available viewport space.
 */
export function FloatingTooltipTrigger({
	tooltip,
	children,
	className,
	interaction = "hover",
	label,
}: {
	tooltip: ReactNode;
	children: ReactNode;
	className: string;
	/** `hover` shows on hover/focus; `press` toggles on click/Enter/Space. */
	interaction?: FloatingTooltipInteraction;
	/** Says what the trigger is for, when its own text does not. */
	label?: string;
}): React.JSX.Element {
	const [visible, setVisible] = useState(false);
	const triggerRef = useRef<HTMLDivElement>(null);
	const tooltipRef = useRef<HTMLDivElement>(null);
	const position = useFloatingTooltipPosition({
		visible,
		triggerRef,
		tooltipRef,
		align: "center",
		placement: "auto",
	});

	const isPress = interaction === "press";

	// Stretches out of whatever was tapped once it knows where it goes, and shrinks back into it.
	const placed = isPress && visible && position != null;
	useLayoutEffect(() => {
		const tip = tooltipRef.current;
		const trigger = triggerRef.current;
		if (!placed || !tip || !trigger) return;
		growInfo(tip, trigger.getBoundingClientRect());
		return () => {
			if (tip.isConnected && trigger.isConnected) shrinkInfo(tip, trigger.getBoundingClientRect());
		};
	}, [placed]);

	useLayoutEffect(() => {
		if (!isPress || !visible) return;

		const onPointerDown = (event: PointerEvent) => {
			const target = event.target;
			if (!(target instanceof Node)) return;
			if (triggerRef.current?.contains(target)) return;
			setVisible(false);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") setVisible(false);
		};

		document.addEventListener("pointerdown", onPointerDown, true);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown, true);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [isPress, visible]);

	const toggle = () => setVisible((prev) => !prev);

	return (
		<>
			<div
				ref={triggerRef}
				tabIndex={0}
				role={isPress ? "button" : undefined}
				aria-label={label}
				aria-expanded={isPress ? visible : undefined}
				className={className}
				onMouseEnter={isPress ? undefined : () => setVisible(true)}
				onMouseLeave={isPress ? undefined : () => setVisible(false)}
				onFocus={isPress ? undefined : () => setVisible(true)}
				onBlur={isPress ? undefined : () => setVisible(false)}
				onClick={isPress ? toggle : undefined}
				onKeyDown={
					isPress
						? (event) => {
								if (event.key === "Enter" || event.key === " ") {
									event.preventDefault();
									toggle();
								}
							}
						: undefined
				}>
				{children}
			</div>
			{visible &&
				typeof document !== "undefined" &&
				document.body &&
				createPortal(
					<TooltipSurface
						ref={tooltipRef}
						className='pointer-events-none text-left'
						style={{
							position: "fixed",
							top: position?.top ?? -9999,
							left: position?.left ?? -9999,
							visibility: position ? "visible" : "hidden",
							zIndex: 9999,
							maxWidth: "min(20rem, calc(100vw - 16px))",
						}}>
						{tooltip}
					</TooltipSurface>,
					document.body,
				)}
		</>
	);
}

export default TooltipSurface;

export type HoverTooltipPlacement = FloatingTooltipPlacement;
export type HoverTooltipAlign = FloatingTooltipAlign;

export interface HoverTooltipProps {
	/** Tooltip body. When empty, children render without a wrapper. */
	content?: string | null;
	/** Keeps the tooltip shut for now. Use this, not empty `content`, for something that changes: adding or removing the wrapper rebuilds the children, and a tap in progress is lost. */
	muted?: boolean;
	children: ReactNode;
	className?: string;
	tooltipClassName?: string;
	/** Prefer above, below, or auto-flip based on viewport space. Defaults to auto. */
	placement?: HoverTooltipPlacement;
	align?: HoverTooltipAlign;
	/** Allow multi-line wrapping for long labels. Short title tooltips stay on one line by default. */
	wrap?: boolean;
}

/**
 * Lightweight hover/focus tooltip for replacing native `title=` attributes.
 * Renders in a portal with viewport-aware positioning and single-line labels by default.
 */
export function HoverTooltip({
	content,
	muted = false,
	children,
	className,
	tooltipClassName,
	placement = "auto",
	align = "center",
	wrap = false,
}: HoverTooltipProps): React.JSX.Element {
	const label = content?.trim();
	const [visible, setVisible] = useState(false);
	const suppressUntilLeaveRef = useRef(false);
	const triggerRef = useRef<HTMLSpanElement>(null);
	const tooltipRef = useRef<HTMLDivElement>(null);
	const position = useFloatingTooltipPosition({
		visible,
		triggerRef,
		tooltipRef,
		align,
		placement,
	});

	if (!label) {
		return <>{children}</>;
	}

	const stretch = (className ?? "").split(/\s+/).includes("w-full");
	const show = () => {
		if (suppressUntilLeaveRef.current) return;
		setVisible(true);
	};
	const hide = () => setVisible(false);
	const dismissUntilLeave = () => {
		suppressUntilLeaveRef.current = true;
		hide();
	};
	const clearSuppress = () => {
		suppressUntilLeaveRef.current = false;
		hide();
	};

	return (
		<>
			<span
				ref={triggerRef}
				className={cn("relative max-w-full", stretch ? "flex w-full" : "inline-flex", className)}
				onMouseEnter={show}
				onMouseLeave={clearSuppress}
				onPointerDown={dismissUntilLeave}
				onClick={dismissUntilLeave}
				onFocusCapture={show}
				onBlurCapture={(event) => {
					const next = event.relatedTarget;
					if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
						suppressUntilLeaveRef.current = false;
						hide();
					}
				}}>
				{children}
			</span>
			{visible &&
				!muted &&
				typeof document !== "undefined" &&
				document.body &&
				createPortal(
					<TooltipSurface
						ref={tooltipRef}
						className={cn(
							"pointer-events-none fixed z-[9999]",
							!wrap && "whitespace-nowrap",
							tooltipClassName,
						)}
						style={{
							top: position?.top ?? -9999,
							left: position?.left ?? -9999,
							visibility: position ? "visible" : "hidden",
							maxWidth: wrap ? "min(20rem, calc(100vw - 16px))" : undefined,
						}}>
						{label}
					</TooltipSurface>,
					document.body,
				)}
		</>
	);
}

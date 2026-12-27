import { isMotionOn } from "@/lib/motion/preference";

/**
 * Sparks and confetti on one shared full-screen canvas. The canvas only exists while something is flying,
 * never takes a tap, and does nothing when animation is turned down.
 */
type Particle = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	born: number;
	life: number;
	color: string;
	size: number;
	/** Confetti only: spin speed and starting angle. */
	spin: number;
	angle: number;
	confetti: boolean;
};

export type BurstTarget = Element | { x: number; y: number } | null | undefined;

export const CLUB_SPARKS = ["#f9ed32", "#fff7a8", "#ffffff", "#ffb52e"];
export const CLUB_CONFETTI = ["#f9ed32", "#1c8841", "#ffffff", "#2ea457", "#E8C547"];

const MAX_PARTICLES = 420;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let particles: Particle[] = [];
let raf = 0;
let last = 0;

function pointOf(target: BurstTarget): { x: number; y: number } | null {
	if (!target) return null;
	if (target instanceof Element) {
		const r = target.getBoundingClientRect();
		if (r.width === 0 && r.height === 0) return null;
		return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
	}
	return target;
}

function ensureCanvas(): boolean {
	if (canvas && ctx) return true;
	const c = document.createElement("canvas");
	const context = c.getContext("2d");
	if (!context) return false;
	const dpr = Math.min(2, window.devicePixelRatio || 1);
	c.width = Math.round(window.innerWidth * dpr);
	c.height = Math.round(window.innerHeight * dpr);
	c.setAttribute("aria-hidden", "true");
	c.dataset.motionParticles = "true";
	Object.assign(c.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "10050" });
	context.scale(dpr, dpr);
	document.body.appendChild(c);
	canvas = c;
	ctx = context;
	return true;
}

function clear(): void {
	cancelAnimationFrame(raf);
	raf = 0;
	particles = [];
	canvas?.remove();
	canvas = null;
	ctx = null;
}

function frame(now: number): void {
	if (!ctx || !canvas) return;
	const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
	last = now;
	ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
	particles = particles.filter((p) => now - p.born < p.life);
	for (const p of particles) {
		const k = (now - p.born) / p.life;
		if (k < 0) continue;
		const drag = p.confetti ? 0.965 : 0.93;
		p.vx *= Math.pow(drag, dt * 60);
		p.vy = p.vy * Math.pow(drag, dt * 60) + (p.confetti ? 620 : 900) * dt;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
		if (p.confetti) {
			const a = p.angle + p.spin * (now - p.born) * 0.001;
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(a);
			ctx.scale(1, Math.cos(a * 1.7));
			ctx.fillStyle = p.color;
			ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
			ctx.restore();
		} else {
			ctx.strokeStyle = p.color;
			ctx.lineWidth = p.size * (1 - k * 0.6);
			ctx.lineCap = "round";
			ctx.beginPath();
			ctx.moveTo(p.x, p.y);
			ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
			ctx.stroke();
		}
	}
	ctx.globalAlpha = 1;
	if (particles.length === 0) {
		clear();
		return;
	}
	raf = requestAnimationFrame(frame);
}

function add(list: Particle[]): void {
	if (!ensureCanvas()) return;
	particles = particles.concat(list).slice(-MAX_PARTICLES);
	if (!raf) {
		last = performance.now();
		raf = requestAnimationFrame(frame);
	}
}

export function fireSparks(
	target: BurstTarget,
	{ count = 60, speed = 620, colors = CLUB_SPARKS, size = 2.2, life = 750 }: { count?: number; speed?: number; colors?: string[]; size?: number; life?: number } = {},
): void {
	if (!isMotionOn()) return;
	const at = pointOf(target);
	if (!at) return;
	const now = performance.now();
	add(
		Array.from({ length: count }, () => {
			const a = Math.random() * Math.PI * 2;
			const v = speed * (0.25 + Math.random() * 0.95);
			return {
				x: at.x,
				y: at.y,
				vx: Math.cos(a) * v,
				vy: Math.sin(a) * v - speed * 0.15,
				born: now,
				life: life * (0.55 + Math.random() * 0.7),
				color: colors[Math.floor(Math.random() * colors.length)],
				size: size * (0.6 + Math.random() * 0.8),
				spin: 0,
				angle: 0,
				confetti: false,
			};
		}),
	);
}

/** Only for real wins: a badge earned, a milestone reached, a record set, the end of Wrapped. */
export function fireConfetti(target: BurstTarget, { count = 130, speed = 900 }: { count?: number; speed?: number } = {}): void {
	if (!isMotionOn()) return;
	const at = pointOf(target);
	if (!at) return;
	const now = performance.now();
	add(
		Array.from({ length: count }, () => {
			const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
			const v = speed * (0.35 + Math.random() * 0.9);
			return {
				x: at.x,
				y: at.y,
				vx: Math.cos(a) * v,
				vy: Math.sin(a) * v,
				born: now,
				life: 1700 + Math.random() * 1000,
				color: CLUB_CONFETTI[Math.floor(Math.random() * CLUB_CONFETTI.length)],
				size: 3 + Math.random() * 3.5,
				spin: (Math.random() - 0.5) * 12,
				angle: Math.random() * 6,
				confetti: true,
			};
		}),
	);
}

export function clearParticles(): void {
	if (canvas) clear();
}

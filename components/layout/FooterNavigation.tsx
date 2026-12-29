"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { HomeIcon, ChartBarIcon, TrophyIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import { prefetchPage } from "@/lib/utils/prefetchPage";
import { useNavigationStore, type MainPage } from "@/lib/stores/navigation";
import { finishRedraw, redrawIcon } from "@/lib/motion/redraw";
import { log } from "@/lib/utils/logger";
import { usePathname } from "next/navigation";
import { useAppRouter } from "@/lib/hooks/useAppRouter";

const navigationItems = [
	{ id: "home" as MainPage, icon: HomeIcon, label: "Home" },
	{ id: "stats" as MainPage, icon: ChartBarIcon, label: "Stats" },
	{ id: "totw" as MainPage, icon: TrophyIcon, label: "TOTW" },
	{ id: "club-info" as MainPage, icon: InformationCircleIcon, label: "Club Info" },
];

export default function FooterNavigation() {
	const { currentMainPage, setMainPage } = useNavigationStore();
	const pathname = usePathname();
	const router = useAppRouter();
	const isProfileRoute = pathname?.startsWith("/profile/") ?? false;

	const navRef = useRef<HTMLElement>(null);
	// Coming back from a profile puts a new bar on screen: finish the drawing there.
	useEffect(() => finishRedraw(navRef.current), []);

	// Hide footer navigation on settings page
	if (currentMainPage === "settings") {
		return null;
	}

	return (
		<motion.nav
			ref={navRef}
			className='md:hidden fixed bottom-0 left-0 right-0 z-50 w-full'
			initial={{ y: 100 }}
			animate={{ y: 0 }}
			transition={{ type: "spring", stiffness: 300, damping: 30 }}>
			<div className='flex items-center px-2 md:px-[15%] py-2 pb-[calc(1rem+5px)] md:pb-[calc(0.75rem+5px)] gap-[5px] mx-0 min-[380px]:mx-5'>
				{navigationItems.map((item) => {
					const Icon = item.icon;
					const isActive = !isProfileRoute && currentMainPage === item.id;

					return (
						<motion.div
							key={item.id}
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							className="flex min-w-0 flex-1 items-center justify-center">
							<button
								data-testid={`nav-footer-${item.id}`}
								onPointerDown={() => prefetchPage(item.id)}
								onClick={(e) => {
									redrawIcon(e.currentTarget);
									log("info", "🔘 [FooterNavigation] Button clicked:", item.id);
									setMainPage(item.id);
									if (pathname !== "/") {
										router.push("/");
									}
								}}
								aria-label={`Navigate to ${item.label}`}
								aria-current={isActive ? "page" : undefined}
								className={`w-full flex flex-col items-center justify-center space-y-1.5 md:space-y-0 md:space-x-2 md:flex-row px-1 min-[380px]:px-4 py-2 rounded-xl border-none outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${
									isActive ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)] hover:text-dorkinians-yellow-text-hover hover:bg-[var(--color-surface)]"
								}`}
								style={isActive ? { backgroundColor: 'rgba(249, 237, 50, 0.2)' } : undefined}>
								<Icon className={`w-6 h-6 ${isActive ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)]"}`} />
								<span className={`text-xs min-[380px]:text-sm font-medium whitespace-nowrap ${isActive ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)]"}`}>{item.label}</span>
							</button>
						</motion.div>
					);
				})}
			</div>
		</motion.nav>
	);
}

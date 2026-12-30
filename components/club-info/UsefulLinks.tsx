"use client";

import { useState } from "react";
import { LinkTiles } from "@/components/motion/scenes/choose";
import { LinkKick } from "@/components/motion/scenes/clubinfo";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";
import { usefulLinks } from "@/config-and-release/config";
import { motion } from "framer-motion";
import { UmamiEvents } from "@/lib/analytics/events";
import { trackEvent } from "@/lib/utils/trackEvent";

export default function UsefulLinks() {
	const allLinks = usefulLinks;
	const matchday = useMatchday();
	const motionOn = useMotionOn();
	const [kicked, setKicked] = useState<{ id: string; count: number } | null>(null);

	// Group links by category
	const groupedLinks = allLinks.reduce(
		(acc, link) => {
			if (!acc[link.category]) {
				acc[link.category] = [];
			}
			acc[link.category].push(link);
			return acc;
		},
		{} as Record<string, typeof allLinks>,
	);

	const categoryLabels = {
		official: "Official Club Links",
		social: "Social Media",
		other: "Other Resources",
	};

	// Define category order
	const categoryOrder = ["official", "social", "other"];

	const open = (link: (typeof allLinks)[number]): void => {
		if (motionOn) setKicked((k) => ({ id: String(link.id), count: (k?.count ?? 0) + 1 }));
		trackEvent(UmamiEvents.UsefulLinkClicked, { linkLabel: link.title, linkCategory: link.category, linkId: link.id });
	};

	if (matchday) {
		return (
			<div className='flex w-full flex-col px-3 py-2 pb-6 md:px-4 md:py-4 lg:px-6' onAnimationEnd={(e) => e.animationName === "sc-kick-sweep" && setKicked(null)}>
				<h2 className='page-title mb-4 text-center text-xl font-bold text-dorkinians-yellow md:text-2xl'>Useful Links</h2>
				<LinkTiles links={allLinks} kicked={kicked?.id} onOpen={(link) => open(link as (typeof allLinks)[number])} ball={(id, inside) => <LinkKick kicked={kicked?.id === id ? kicked.count : 0}>{inside}</LinkKick>} />
				<p className='mt-5 text-center text-xs text-white/70 md:text-sm' data-testid='useful-links-photo-credit'>
					Player photos courtesy of Simon Roe.
				</p>
			</div>
		);
	}

	return (
		<div className='flex w-full flex-col px-3 py-2 pb-6 md:px-4 md:py-4 lg:px-6'>
			<h2 className='page-title text-xl md:text-2xl font-bold text-dorkinians-yellow mb-4 md:mb-6 text-center'>Useful Links</h2>

			<div className='grid grid-cols-1 gap-6 pb-4 pr-2 lg:grid-cols-2 lg:gap-8'>
				{categoryOrder.map((category, categoryIndex) => {
					const links = groupedLinks[category];
					if (!links || links.length === 0) return null;

					return (
						<motion.div
							key={category}
							initial={{ opacity: 0, y: 20 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: categoryIndex * 0.1 }}
							className='space-y-4'>
							<h3 className='section-title text-base md:text-lg font-semibold text-yellow-300 border-b border-yellow-400/30 pb-2'>
								{categoryLabels[category as keyof typeof categoryLabels]}
							</h3>

							<div className='grid grid-cols-1 gap-2 md:gap-3'>
								{links.map((link, linkIndex) => (
									<motion.a
										key={link.id}
										href={link.url}
										target='_blank'
										rel='noopener noreferrer'
										onClick={() => open(link)}
										initial={{ opacity: 0, x: -20 }}
										animate={{ opacity: 1, x: 0 }}
										transition={{ delay: categoryIndex * 0.1 + linkIndex * 0.05 }}
										className='block p-3 md:p-4 rounded-lg hover:bg-yellow-400/10 transition-colors group'
										style={{
											background: "linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05))",
										}}
										whileHover={{ scale: 1.02 }}
										whileTap={{ scale: 0.98 }}>
										<div className='relative flex items-start justify-between'>
											<div className='flex-1'>
												<h4 className='sub-title text-sm md:text-base font-medium text-white group-hover:text-yellow-300 transition-colors'>{link.title}</h4>
												<p className='text-xs md:text-sm text-yellow-100 mt-1'>{link.description}</p>
											</div>
											<svg
												className='w-3 h-3 md:w-4 md:h-4 text-yellow-400 ml-2 flex-shrink-0 group-hover:translate-x-1 transition-transform'
												fill='none'
												stroke='currentColor'
												viewBox='0 0 24 24'>
												<path
													strokeLinecap='round'
													strokeLinejoin='round'
													strokeWidth={2}
													d='M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14'
												/>
											</svg>
										</div>
									</motion.a>
								))}
							</div>
						</motion.div>
					);
				})}
			</div>

			<p className='mt-2 text-center text-xs md:text-sm text-white/70' data-testid='useful-links-photo-credit'>
				Player photos courtesy of Simon Roe.
			</p>
		</div>
	);
}

"use client";

import SidebarNavigation from "@/components/layout/SidebarNavigation";
import Header from "@/components/layout/Header";
import FooterNavigation from "@/components/layout/FooterNavigation";
import { useAppRouter } from "@/lib/hooks/useAppRouter";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
	const router = useAppRouter();

	const handleSettingsClick = () => {
		// This is already on the settings page, so do nothing or navigate back
		if (typeof window !== "undefined") {
			const previousMainPage = localStorage.getItem("dorkinians-previous-main-page");
			if (previousMainPage && previousMainPage !== "settings") {
				localStorage.setItem("dorkinians-current-main-page", previousMainPage);
			} else {
				localStorage.setItem("dorkinians-current-main-page", "home");
			}
		}
		router.push("/");
	};

	const handleFilterClick = () => {
		// Not applicable on settings page
	};

	const handleMenuClick = () => {
		// Not applicable on settings page
	};

	return (
		<div className='min-h-screen'>
			{/* Desktop Sidebar Navigation */}
			<SidebarNavigation 
				onSettingsClick={handleSettingsClick} 
				isSettingsPage={true}
				onFilterClick={handleFilterClick} 
				showFilterIcon={false}
				onMenuClick={handleMenuClick}
				showMenuIcon={false}
			/>

			{/* Mobile Header */}
			<Header 
				onSettingsClick={handleSettingsClick} 
				isSettingsPage={true}
				onFilterClick={handleFilterClick} 
				showFilterIcon={false}
				onMenuClick={handleMenuClick}
				showMenuIcon={false}
			/>

			{/* Main Content */}
			<main className='main-content-container settings-page'>
				<div className='frosted-container settings-frosted-container'>
					<div 
						className='desktop-content-cap h-full overflow-y-auto'
						style={{ 
							WebkitOverflowScrolling: 'touch',
							touchAction: 'pan-y'
						}}>
						{children}
					</div>
				</div>
			</main>

			{/* Mobile Footer Navigation - Hidden on settings page */}
		</div>
	);
}

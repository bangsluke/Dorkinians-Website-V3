"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { XMarkIcon, BugAntIcon, LightBulbIcon } from "@heroicons/react/24/outline";
import { APP_VERSION } from "@/lib/config/appVersion";
import Input, { Textarea } from "@/components/ui/Input";
import FullscreenModalContent from "./FullscreenModalContent";
import ModalWrapper from "./ModalWrapper";
import { InThePost } from "@/components/motion/scenes/panels";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";
import { useNavigationStore } from "@/lib/stores/navigation";
import { UmamiEvents } from "@/lib/analytics/events";
import { trackEvent } from "@/lib/utils/trackEvent";

interface FeedbackModalProps {
	isOpen: boolean;
	onClose: () => void;
}

type FeedbackType = "bug" | "feature";

export default function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
	const { selectedPlayer } = useNavigationStore();
	const matchday = useMatchday();
	
	// Get selectedPlayer from store or localStorage as fallback
	const getSelectedPlayer = (): string | null => {
		if (selectedPlayer) return selectedPlayer;
		if (typeof window !== "undefined") {
			const stored = localStorage.getItem("dorkinians-selected-player");
			return stored || null;
		}
		return null;
	};
	
	const currentSelectedPlayer = getSelectedPlayer();
	const [feedbackType, setFeedbackType] = useState<FeedbackType>("bug");
	const initialName = currentSelectedPlayer || "";
	const [name, setName] = useState(initialName);
	const [message, setMessage] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
	const nameInputRef = useRef<HTMLInputElement>(null);

	// Pre-populate name with selectedPlayer when modal opens
	useEffect(() => {
		if (isOpen) {
			trackEvent(UmamiEvents.FeedbackModalOpened, { section: "settings" });
			const playerName = getSelectedPlayer();
			if (playerName) {
				setName(playerName);
				// Select the text after a delay to ensure the input is focused
				setTimeout(() => {
					if (nameInputRef.current) {
						nameInputRef.current.focus();
						nameInputRef.current.select();
					}
				}, 200);
			} else {
				setName("");
			}
		}
	}, [isOpen, selectedPlayer]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!name.trim() || !message.trim()) {
			return;
		}

		setIsSubmitting(true);
		setSubmitStatus("idle");

		try {
			const response = await fetch("/api/feedback", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					type: feedbackType,
					name: name.trim(),
					message: message.trim(),
					version: APP_VERSION,
					timestamp: new Date().toISOString(),
				}),
			});

			if (response.ok) {
				trackEvent(UmamiEvents.FeedbackSubmitted, { type: feedbackType, status: "success" });
				setSubmitStatus("success");
				setTimeout(() => {
					onClose();
					// Reset form
					setName("");
					setMessage("");
					setFeedbackType("bug");
					setSubmitStatus("idle");
				}, isMotionOn() ? 4200 : 2000);
			} else {
				trackEvent(UmamiEvents.FeedbackSubmitted, { type: feedbackType, status: "error" });
				setSubmitStatus("error");
			}
		} catch (error) {
			console.error("Error submitting feedback:", error);
			trackEvent(UmamiEvents.FeedbackSubmitted, { type: feedbackType, status: "error" });
			setSubmitStatus("error");
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleClose = () => {
		if (!isSubmitting) {
			onClose();
			// Reset form
			setName("");
			setMessage("");
			setFeedbackType("bug");
			setSubmitStatus("idle");
		}
	};

	if (!isOpen) return null;

	if (typeof window === 'undefined') {
		return null;
	}

	const modalContent = (
		<ModalWrapper
			isOpen={isOpen}
			onClose={handleClose}
			backdropClassName="fixed inset-0 bg-black/50 z-[9999]"
			modalClassName="fixed inset-0 h-screen w-screen z-[10000] shadow-xl"
			ariaLabel={feedbackType === "bug" ? "Report a Bug" : "Request a Feature"}
			initialFocusRef={nameInputRef}>
			<FullscreenModalContent backgroundColor="rgb(14, 17, 15)">
				{/* Header */}
				<div className='flex-shrink-0 flex justify-between items-center p-4 border-b border-[var(--color-border)]'>
					<div className='flex items-center space-x-3 flex-1 justify-center'>
						<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
							{feedbackType === "bug" ? (
								<BugAntIcon className='w-5 h-5 text-dorkinians-yellow' />
							) : (
								<LightBulbIcon className='w-5 h-5 text-dorkinians-yellow' />
							)}
						</div>
						<h2 className='pop-title text-xl font-bold text-[var(--color-text-primary)]'>{feedbackType === "bug" ? "Report a Bug" : "Request a Feature"}</h2>
					</div>
					<button
						onClick={handleClose}
						disabled={isSubmitting}
						className='min-w-[44px] min-h-[44px] p-2 rounded-full hover:bg-[var(--color-surface-elevated)] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'
						aria-label='Close feedback modal'>
						<XMarkIcon className='w-6 h-6' />
					</button>
				</div>

				{/* Scrollable content */}
				{matchday && submitStatus === "success" ? (
					<InThePost message={`Thank you! Your ${feedbackType === "bug" ? "bug report" : "feature request"} has been sent.`} />
				) : (
				<div className='flex-1 overflow-y-auto min-h-0 px-6 pt-4' style={{ WebkitOverflowScrolling: 'touch' }}>
					{/* Type Toggle */}
					<div className='mb-6'>
						<div className='flex bg-[var(--color-surface)] rounded-lg p-1'>
							<button
								type='button'
								onClick={() => setFeedbackType("bug")}
								className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md transition-all ${
									feedbackType === "bug" ? "bg-dorkinians-yellow text-black shadow-sm" : "text-[var(--color-text-primary)] hover:text-dorkinians-yellow"
								}`}>
								<BugAntIcon className='w-4 h-4' />
								<span className='text-sm font-medium'>Bug Report</span>
							</button>
							<button
								type='button'
								onClick={() => setFeedbackType("feature")}
								className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md transition-all ${
									feedbackType === "feature" ? "bg-dorkinians-yellow text-black shadow-sm" : "text-[var(--color-text-primary)] hover:text-dorkinians-yellow"
								}`}>
								<LightBulbIcon className='w-4 h-4' />
								<span className='text-sm font-medium whitespace-nowrap'>Feature Request</span>
							</button>
						</div>
					</div>

					{/* Form */}
					<form onSubmit={handleSubmit} className='space-y-4'>
						{/* Name Field */}
						<div>
							<Input
								ref={nameInputRef}
								type='text'
								id='name'
								label='Your Name'
								value={name}
								onChange={(e) => setName(e.target.value)}
								onFocus={(e) => {
									const playerName = getSelectedPlayer();
									if (playerName && e.target.value === playerName) {
										e.target.select();
									}
								}}
								required
								disabled={isSubmitting}
								placeholder='Enter your name'
								size="md"
							/>
							<p className='text-xs text-gray-400 mt-1'>This helps me follow up if I have questions</p>
						</div>

						{/* Message Field */}
						<div>
							<Textarea
								id='message'
								label={feedbackType === "bug" ? "Bug Description" : "Feature Description"}
								value={message}
								onChange={(e) => setMessage(e.target.value)}
								required
								disabled={isSubmitting}
								rows={4}
								placeholder={
									feedbackType === "bug"
										? "Describe the bug you encountered, including steps to reproduce it..."
										: "Describe the feature you'd like to see added..."
								}
								size="md"
							/>
						</div>

						{/* Send Button */}
						<div className='flex justify-center pt-2'>
							<button
								type='submit'
								disabled={isSubmitting || !name.trim() || !message.trim()}
								className='px-5 py-2 bg-dorkinians-yellow text-black text-sm font-semibold rounded-lg hover:bg-dorkinians-yellow/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'>
								Send
							</button>
						</div>

						{/* Submit Status */}
						{submitStatus === "success" && (
							<div className='p-3 bg-green-500/20 border border-green-500/50 rounded-md'>
								<p className='text-sm text-green-400'>Thank you! Your {feedbackType === "bug" ? "bug report" : "feature request"} has been sent.</p>
							</div>
						)}

						{submitStatus === "error" && (
							<div className='p-3 bg-red-500/20 border border-red-500/50 rounded-md'>
								<p className='text-sm text-red-400'>Sorry, there was an error sending your message. Please try again.</p>
							</div>
						)}
					</form>
				</div>
				)}

				{/* Close Button at Bottom */}
				<div className='flex-shrink-0 flex justify-center p-4 border-t border-[var(--color-border)]'>
					<button
						type='button'
						onClick={handleClose}
						disabled={isSubmitting}
						className='px-5 py-2 bg-dorkinians-yellow text-black text-sm font-semibold rounded-lg hover:bg-dorkinians-yellow/90 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'>
						Close
					</button>
				</div>
			</FullscreenModalContent>
		</ModalWrapper>
	);

	return createPortal(modalContent, document.body);
}

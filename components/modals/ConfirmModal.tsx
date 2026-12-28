"use client";

import { useRef } from "react";
import ModalWrapper from "./ModalWrapper";
import Button from "@/components/ui/Button";
import { useMatchday } from "@/lib/motion/preference";

interface ConfirmModalProps {
	isOpen: boolean;
	onClose: () => void;
	onConfirm: () => void;
	title?: string;
	message: string;
}

export default function ConfirmModal({
	isOpen,
	onClose,
	onConfirm,
	title = "Confirm",
	message,
}: ConfirmModalProps) {
	const matchday = useMatchday();
	const confirmButtonRef = useRef<HTMLButtonElement>(null);

	const handleConfirm = () => {
		onConfirm();
		onClose();
	};

	return (
		<ModalWrapper
			isOpen={isOpen}
			onClose={onClose}
			backdropClassName={`fixed inset-0 z-[10003] ${matchday ? "bg-black/80" : "bg-black"}`}
			modalClassName="fixed inset-0 z-[10004] flex items-center justify-center p-4"
			ariaLabel={title}
			initialFocusRef={confirmButtonRef}
			grows={!matchday}>
			{matchday ? (
				// Shown a card: a yellow one, flicked up from the pocket.
				<div className='mo-card' data-testid='confirm-card'>
					<h2 className='sc-big'>{title}</h2>
					<p>{message}</p>
					<button ref={confirmButtonRef} type='button' className='bg-[#0f0f0f] text-white' onClick={handleConfirm}>
						OK
					</button>
					<button type='button' className='mt-2' onClick={onClose}>
						Cancel
					</button>
				</div>
			) : (
			<div className="bg-[var(--color-surface)] rounded-lg shadow-xl max-w-md w-full p-6 border border-[var(--color-border)]">
				<h2 className="text-xl font-semibold text-[var(--color-text-primary)] mb-4">
					{title}
				</h2>
				<p className="text-[var(--color-text-primary)]/80 mb-6">
					{message}
				</p>
				<div className="flex gap-3 justify-end">
					<Button
						variant="secondary"
						size="md"
						onClick={onClose}
						type="button">
						Cancel
					</Button>
					<Button
						ref={confirmButtonRef}
						variant="primary"
						size="md"
						onClick={handleConfirm}
						type="button">
						OK
					</Button>
				</div>
			</div>
			)}
		</ModalWrapper>
	);
}

"use client";

import { useEffect } from "react";
import { consumePwaUpdateResultToast } from "@/lib/services/pwaUpdateService";
import { useToast } from "@/lib/hooks/useToast";

/**
 * Shows the post-reload update success/error toast only.
 * The "Update Available" banner lives in UpdateToast (main page) to avoid duplicates.
 */
export default function PWAUpdateNotification() {
	const { showSuccess, showError } = useToast();

	useEffect(() => {
		const result = consumePwaUpdateResultToast();
		if (result === "success") {
			showSuccess("Update Successful");
		} else if (result === "error") {
			showError("Update Unsuccessful");
		}
	}, [showSuccess, showError]);

	return null;
}

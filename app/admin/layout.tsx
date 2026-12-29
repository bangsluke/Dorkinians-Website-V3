import { redirect } from "next/navigation";
import SessionProvider from "@/components/SessionProvider";
import { isAuthorized } from "@/lib/auth/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
	// proxy.ts only checks that a session cookie exists; this checks that it is a valid admin session
	if (!(await isAuthorized())) {
		redirect("/api/auth/signin?callbackUrl=/admin");
	}
	return (
		<SessionProvider>
			<div data-own-look className='contents'>
				{children}
			</div>
		</SessionProvider>
	);
}

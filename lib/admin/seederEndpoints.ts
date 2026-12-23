/** Seeder (Heroku) endpoints the admin panel may reach through /api/admin/seeder. Anything else is refused. */
const JOB_ID = "[A-Za-z0-9_-]{1,100}";

const ALLOWED: Record<"GET" | "POST", RegExp[]> = {
	GET: [
		/^health$/,
		/^jobs$/,
		/^api\/debug\/jobs$/,
		/^api\/storage\/stats$/,
		new RegExp(`^api/debug/jobs/${JOB_ID}$`),
		new RegExp(`^status/${JOB_ID}$`),
		new RegExp(`^logs/${JOB_ID}/warnings$`),
	],
	POST: [/^jobs\/clear-all$/, new RegExp(`^jobs/${JOB_ID}/kill$`)],
};

export function isAllowedSeederPath(method: "GET" | "POST", path: string): boolean {
	return ALLOWED[method].some((pattern) => pattern.test(path));
}

/** Same-origin URL for a seeder endpoint; the server adds the seeder key, so the browser never needs it. */
export function adminSeederUrl(path: string): string {
	return `/api/admin/seeder/${path.replace(/^\/+/, "")}`;
}

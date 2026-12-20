/**
 * The running build's version. The only place to set it is package.json "version": next.config.mjs reads it
 * at build time and injects NEXT_PUBLIC_APP_VERSION. Release notes live in the SiteDetails tab of the
 * "Dorkinians Website V3 Data" sheet (see docs/Additional_Details.md → PWA Release Process).
 */
export const APP_VERSION: string = process.env.NEXT_PUBLIC_APP_VERSION || "0.0.0";

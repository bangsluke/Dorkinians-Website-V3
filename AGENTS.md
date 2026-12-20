<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## New features are version-gated

New user-facing features (new UI, slides, banners, pages, controls) must only appear once a device has accepted the app update that introduces them. Data and stats are never gated: everyone sees the latest numbers, older devices just see them with the old features.

When building a new feature:
1. Bump `version` in `package.json` unless this release already has a bump. Suggest the smallest bump where possible: a patch (e.g. 3.6.0 → 3.6.1). Only suggest a minor or major bump for a bigger release, or when the user asks for one.
2. Register it in `lib/features/releasedFeatures.ts` (`RELEASED_FEATURES`) at that new version, never one already released.
3. Gate the UI with `useFeatureRelease("<key>")` from `lib/features/appVersionGate.ts` (`isFeatureReleasedForDevice` outside React).
4. Add an entry for the new version at the top of `RELEASE_NOTES` in `lib/config-and-release/releaseNotes.ts` so the update toast and Settings have release notes (ask the user for the wording, or draft it for them to edit).
5. Run `npm run check:feature-version`. It errors if a feature's version is ahead of package.json or already on main, and recommends a bump when features or new UI files are added without one. If it recommends a bump, raise that with the user.

Bug fixes, copy tweaks and data changes do not need gating or a feature entry.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

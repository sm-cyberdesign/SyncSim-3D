// Savio / SyncSim-3D release version.
// Bump APP_VERSION in every change that will be published, and add a line to CHANGELOG.md.
// The version shows on the landing page footer, in the Range Master console,
// and at /api/version, so you can confirm which build is live after publishing.
export const APP_VERSION = '0.4.0';

// Build time is stamped by Vite when the app is built or served (see vite.config.ts).
declare const __BUILD_TIME__: string | undefined;
export const BUILD_TIME: string =
  typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '';

export function versionLabel(): string {
  if (!BUILD_TIME) return `v${APP_VERSION}`;
  const d = new Date(BUILD_TIME);
  const stamp = isNaN(d.getTime())
    ? BUILD_TIME
    : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return `v${APP_VERSION} · built ${stamp}`;
}

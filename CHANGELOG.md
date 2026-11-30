# Savio (SyncSim-3D) release history

The version number appears on the landing page footer, in the Range Master console header, and at `/api/version`.
After you pull into Google AI Studio and publish, check that the live app shows the newest version below.

| Version | Date | What changed |
|---|---|---|
| 0.4.0 | 2026-11-29 | Version number shown in the app and at `/api/version`. Top-left icon in the Range Master console now opens a menu (session info, copy join link, QR code, players, shared display, sign out). Next-round button stops at the last round. Clock button reads Start before the exercise begins, then Pause / Resume. Top right now shows only Emergency Halt; Shared 3D display, Sign out and the join QR code moved into the top-left menu. Range Master can add or remove seats in each command center (up to 8) and switch any seat between a player and an AI bot. Evidence Manager labels each packet with its target command center (Technical CC, Security CC or both) and can filter by it; players and the shared display see the same label. Injects now flow automatically after Start (MSEL: right after the previous one, after scenario time passes, or when a team answers); Range Master has a speed dial (1 hr = 30 sec to real time), a scenario clock, an inject timeline instead of Previous/Next, and an Inject Console with target, trigger, status, Send now and Mark answered. Players acknowledge and respond to injects for their command center. |
| 0.3.0 | 2026-11-29 | Range Master sign-in accepts any capitalization and explains why sign-in failed. |
| 0.2.0 | 2026-11-29 | "Facilitator" renamed to "Range Master"; Sign out button added to the console. |
| 0.1.0 | 2026-11-29 | MVP: Line Pressure scenario, Tech and Security command centers, AI bot rooms, secured Range Master controls. |

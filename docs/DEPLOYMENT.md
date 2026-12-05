# Deployment

## Local Docker development

Compose runs the Vite development server in `web` and the browser suite in an on-demand `e2e` container. The web service publishes port 5173 to the host loopback interface. Preferences and exercise results stay in the host browser's IndexedDB. See the [local workflow](../README.md#run-with-docker) and [testing commands](TESTING.md#local-verification).

## Hosted deployment

Proposed Cloudflare Pages projects for apps/landing and apps/web. Same repo, separate build commands and output directories; verify current Cloudflare limits and settings before provisioning. Landing root domain, PWA app subdomain; DNS/ownership not verified. Start on preview hostname if needed, but migrate/export before users rely on persistent data at final origin.
HTTPS required for MIDI and service workers; local development on localhost. Configure SPA route fallback for app, scoped service worker, cache versioning and update prompt when no active music session. CSP permits only necessary origins incl. approved media and official embeds; external manifest fetches need explicit validation and CORS. No credentials in frontend. Static hosting target zero monthly infrastructure cost within applicable terms; domain, assets and future sync may cost money. CI GitHub Actions with pnpm lockfile and Node LTS pinned after verification. Preview then production; avoid accidental deployment from unreviewed branches. No deployment has been performed.

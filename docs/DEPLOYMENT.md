# Deployment

## Local Docker development

Compose runs the Vite development server in `web` and the browser suite in an on-demand `e2e` container. The web service publishes port 5173 to the host loopback interface and hot-reloads bind-mounted web and workspace sources. Dependencies and Vite configuration live in the image. Rebuild the service after changing them. Preferences and exercise results stay in the host browser's IndexedDB. See the [local workflow](../README.md#run-with-docker) and [testing commands](TESTING.md#local-verification).

## Hosted deployment

Proposed Cloudflare Pages projects for apps/landing and apps/web. Same repo, separate build commands and output directories; verify current Cloudflare limits and settings before provisioning. Landing root domain, PWA app subdomain; DNS/ownership not verified. Start on preview hostname if needed, but migrate/export before users rely on persistent data at final origin.
HTTPS required for MIDI and service workers; local development on localhost. Configure SPA route fallback for app, scoped service worker, cache versioning and update prompt when no active music session. CSP permits only necessary origins incl. approved media and official embeds; external manifest fetches need explicit validation and CORS. No credentials in frontend. Static hosting target zero monthly infrastructure cost within applicable terms; domain, assets and future sync may cost money. CI GitHub Actions with pnpm lockfile and Node LTS pinned after verification. Preview then production; avoid accidental deployment from unreviewed branches. No deployment has been performed.

## Offline practice

Serve the entire production output at the app origin root. The build emits `offline-manifest.json` with the byte size and SHA-256 of the app shell, bundled assets and license notices. Serve it and `offline-worker.js` without a long-lived HTTP cache, and serve the worker with a JavaScript media type. Keep build files and their manifest on the same release so the offline manager can verify them. Avoid HTML rewriting on the shell used by the manifest. Keep SPA route fallback for Learn, Studio and Settings. Local Vite development does not enable downloads. The Docker browser suite runs a production preview for offline checks.

To try the offline catalog interactively in Docker, serve the production build from a separate local port. Keep using that origin when testing saved downloads.

```sh
docker compose run --build --rm -p 127.0.0.1:4174:4174 web sh -ec 'pnpm build && pnpm --filter @zyphonia/web exec vite preview --host 0.0.0.0 --port 4174 --strictPort'
```

Open [the local production catalog](http://localhost:4174/learn/songs/catalog).

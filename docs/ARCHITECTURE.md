# Architecture
## Decisions
ADR-001: Local-first PWA, no custom backend in MVP. Optional Supabase Auth/Postgres with RLS later, never required to play.
ADR-002: pnpm workspace monorepo: apps/web, apps/landing; packages/music-engine, learning-engine, content, storage, ui, config. Start only packages needed by the first slice.
ADR-003: root domain landing; app subdomain single origin with /learn and /studio. Separate origins isolate IndexedDB/cache/service workers; split only after explicit migration/sync design. Domain ownership unverified.
ADR-004: Pure TypeScript domain + ports/adapters; React UI subscribes to bounded snapshots, not audio-rate events. No microfrontends.
## Stack
React, TypeScript, Vite, Tailwind, shadcn/ui, Lucide, React Router, Zustand, react-i18next, Zod, Dexie, vite-plugin-pwa; WebMidi.js, Tone.js, Tonal.js, @tonejs/midi, abcjs, OpenSheetMusicDisplay; Vitest, Playwright, axe-core. mitt, Storybook, Motion and resizable panel library are proposed; add as needed. Verify current package APIs and licenses during scaffold.
## Flow
MIDI adapter -> normalized event -> router -> audio / evaluation / recorder / bounded UI snapshot. Transport provides common clock. Content parsers -> canonical score/chord timeline -> learning engine. Storage ports -> Dexie. Service worker caches approved resources with versioned manifests. Public assets fetch with HTTPS/CORS. Optional cloud adapter later.
## Safety and reliability
Audio unlock after gesture, MIDI permission handling, device disconnect cleanup, no unintended MIDI echo, all-notes-off, sustain state. Prevent competing tabs from controlling one session where feasible. Use same-origin secondary window with BroadcastChannel; no assumed cross-origin data access. Validate messages and recover from disconnect.
## Boundaries
Music core contains pure domain plus interfaces; Web MIDI/Web Audio adapters belong in browser infrastructure. UI rendering is not timing source. Repositories version schemas and support portable export. No private credentials in frontend. Optional Supabase uses publishable key and verified per-user RLS, explicit consent and conflict handling; never expose service role key.

## M0 workspace

- `apps/web` contains the React app, the Browser MIDI and Tone.js adapters, the SVG piano, and the Learn, Studio and Settings routes. The root redirects to Learn.
- `packages/music-engine` normalizes MIDI bytes and routes notes by source, channel and pitch. It also supplies note names, tuning and piano geometry.
- `packages/learning-engine` evaluates the built-in patient-mode exercise independently of browser APIs.
- `packages/storage` persists preferences and attempt history in IndexedDB with Dexie.

M0 uses native Web MIDI for input. The router calls the audio port synchronously. UI note and pedal updates are coalesced to browser animation frames. Timing for live synthesis uses the Web Audio clock. Tempo maps and transport scheduling are future work.

## M1 workspace

The music engine parses text and ChordPro charts, transposes chord symbols, and derives MIDI voicings. The learning engine evaluates those voicings through the same patient-mode rules as the built-in lessons. The browser schedules the metronome against the audio clock independently of scoring. Learn loads the song view and notation renderer on demand. IndexedDB stores original charts locally, and backup validation runs when a song is saved or a backup is opened.

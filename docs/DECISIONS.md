# Decisions and open items

The [PRD](PRD.md) records approved product requirements. [Architecture](ARCHITECTURE.md) records ADR-001 through ADR-004. Domain ownership, GitHub repository ownership, the copyright notice, physical MIDI compatibility and latency remain open. Resolve the first repertoire songs in M1.

## ADR-005 · Native MIDI input for M0

Use the browser's Web MIDI API behind an input-only adapter. M0 needs permission, port discovery, connection state and channel messages. Native MIDI supplies those capabilities and keeps the workspace independent of WebMidi.js. The adapter requests access with SysEx disabled, opens one selected input, flushes that source on disconnect and retries its ID on reconnect. It requests no MIDI output.

## ADR-006 · Live synth scope and clock

Use 32 bounded Tone.js voices with a shared output level and limiter. Live input plays at the current audio clock time, preserving source timestamps in the music event contract for later use. Hardware-only mode mutes the web synth. The keyboard's Local Control determines whether its built-in sound plays in the other modes. Switching tabs or losing window focus clears browser note state. Per-device latency calibration, output routing and transport scheduling are deferred.

## ADR-007 · First patient-mode exercise and persistence

Use a built-in four-step C-major exercise. Single-note steps require exact pitches. The chord step requires C4, E4 and G4 physically held together with no extra keys. The order and time between chord attacks are unrestricted. Pedal-held voices do not count toward the held pitches. Pitch accuracy is completed steps divided by completed steps plus wrong pitches, rounded to a whole percent. The mastery threshold remains 85%. Save settings and completed results in versioned IndexedDB. Live exercise position stays in memory. The landing page, installable PWA and offline downloads are outside M0.

## ADR-008 · Docker Compose for local app tests

Keep native pnpm available for routine development. Use Compose whenever a test starts or restarts Zyphonia. The `web` service provides Vite with hot reload at `http://localhost:5173`, so the host browser retains the same origin for MIDI permissions and IndexedDB. The on-demand `e2e` service provides its own Vite instance and a Chromium build matched to the workspace Playwright version. Both services use the same Node.js major version, pnpm version and workspace lockfile. Docker is scoped to local development and verification. The hosted app remains a static build.

## ADR-009 · First repertoire and pitch-only rehearsal

Start M1 with Amazing Grace, Holy, Holy, Holy and A Mighty Fortress Is Our God, using chord-only reductions of sourced public-domain settings. Queue Für Elise, the C-major prelude BWV 846 and the C-major sonata K. 545 for later classical repertoire. Keep user chart source in IndexedDB. Translate chord labels for the selected note naming system and derive voicings by transposition. Patient mode waits for the current held chord. A loop repeats a selected chord range without writing a full-song attempt. Tempo is a separate audio-clock metronome, with no timing score in M1.

## ADR-010 · Notation and local backup

Use a lazy-loaded VexFlow treble staff with a text equivalent for the reading lesson. Use Zod to validate the versioned local backup and bound chart records. Restore updates preferences and merges missing song and attempt IDs atomically, while keeping the current device's MIDI preference.

## ADR-011 · Clock and scoring for the first timed lesson

Use the same Web Audio clock for click scheduling, the four-beat count-in, the piano roll and note matching. The input router passes the original event timestamp so delayed event delivery can be mapped back onto the audio clock. In hardware-only mode the transport runs silently and the learner can use the visual beat cues. An interrupted take is discarded. Store one tap-calibrated offset per browser profile for this slice. The [learning engine](LEARNING_ENGINE.md#m2-timed-keyboard-exercise) describes the timing windows and score.

## ADR-012 · Calculate review dates from completed attempts

Use the local attempt history as the source for spaced review dates and daily practice status. This includes existing attempts and avoids maintaining a second schedule during backup merge or cross-tab practice. Only completed exercises change the schedule. Track each timed tempo and each chart transposition separately so a review opens the exact exercise that earned it. Session minutes are suggestions and remain independent of the audio transport.

## ADR-013 · Import MIDI pitches for patient practice

Use a bounded Standard MIDI File reader for the import slice. The current practice flow needs track identity, note-on pitch and tick order. It preserves the original bytes so later playback and score work can read duration, tempo and other supported events from the source. There is no added runtime dependency for this reader.

## ADR-014 · Import a single ABC tune for patient practice

Read a bounded subset of ABC to derive pitches for the same practice component used by local MIDI. Preserve the original tune in IndexedDB and backups. Reject unsupported syntax that could change which notes the learner practices. Full notation rendering and playback can use the preserved source when those features are added.

## ADR-015 · Use native XML parsing for MusicXML import

Use the browser's XML parser and pass the detached document tree to the music engine. This adds no dependency. Strip the recognized historical MusicXML public DTD declaration before parsing and reject custom document declarations. Read only the fields needed for local pitch practice and never insert the imported XML into the page. Preserve the original score so later notation and timed playback can use it.

## ADR-016 · Play local audio with the browser media element

Keep imported MP3 and WAV recordings in IndexedDB and play them through a browser media element with revocable object URLs. File validation checks metadata before persisting an import. This supports seeking and variable-speed practice without audio transcoding or new dependencies. Keep the original bytes available for download, separate from the bounded JSON backup. The synth and media player each handle their own clocks. Connecting recordings to song timelines is a later slice.

## ADR-017 · Attach media to chord charts with manual markers

Store time markers separately from chart sources and patient-mode score data. Local audio provides the playback clock and highlights the latest saved marker. YouTube opens through the official privacy-enhanced iframe after a user action. The requested URL contains the video ID, the selected start time and the interface language. The app keeps chart data local and uses the player as provided. Closing the panel or invoking Stop sound stops local playback and unloads the iframe.

## ADR-018 · Start classical practice with short sourced excerpts

Ship three opening excerpts with local VexFlow notation and playable targets drawn from the same data. Keep adaptations visible in the practice view and link to complete source editions. These excerpts introduce note reading and are independent of full-score practice, piano fingering and performance evaluation.

## ADR-019 · Offer an opt-in offline build and licensed catalog

List the six sourced repertoire entries in a public catalog with an edition link and a direct practice link. Download one build at a time because the exercises share application and notation bundles. Verify byte sizes and hashes before switching the saved download pointer. The service worker keeps online navigation current and falls back to the downloaded shell when navigation cannot reach the network. It intercepts app routes and same-origin build assets only. Worker updates follow the browser’s normal lifecycle without a forced activation or reload. External recordings, source links and YouTube need a connection.

## ADR-020 · Add manifest-backed synths and record Studio input

Keep built-in synth definitions as versioned local manifests with oscillator, envelope and gain. The selected ID is a portable preference. The initial instruments use the browser synth and require no sampled audio.

Record normalized note and sustain messages from Studio input. Preserve channel and velocity and use the monotonic input timestamps. Finish with note-offs and pedal release for any held input. Each completed take is bounded to 30 minutes or 12,000 captured messages, plus cleanup messages. Export a standard MIDI file with millisecond timing at a fixed 120 BPM reference.

## ADR-021 · Hot-reload Docker source with bind mounts

Mount web and workspace source directories read-only into the development container. Enable polling in that container so file changes on the host reach Vite consistently. Keep dependencies in the built image and run end-to-end tests from the separate image. The web startup command enables hot reload without a separate watcher command.

## ADR-022 · Mix two synth parts and generated backing in Studio

Keep the selected instrument as Studio’s primary sound. Layer mode sends each note to both sounds. Split mode sends notes below the chosen pitch to the second sound, including when that pitch falls outside the visible piano range. Changing a sound or switching the routing clears the browser’s held voices. Subsequent note attacks use the new routing. Independent channel gains and a master gain feed the existing limiter. Learn uses its usual instrument level.

Generate local bass and chord patterns in straight 4/4 and waltz 3/4 over a transposable I–vi–IV–V loop. Schedule quarter-note events against the audio clock and skip late beats while keeping the loop in phase. Stop sound, leaving Studio, focus loss and audio suspension cancel the backing. Generated notes go directly to the browser synth. MIDI takes capture the player’s input events.

Store one current Studio mix in preferences and include it in the existing JSON backup format. Older backups preserve the destination mix. ADR-023 adds named presets. Imported backing is later work.

## ADR-023 · Recall a setlist from local presets

A sound preset captures the primary instrument and the full Studio mix. Global sound output and MIDI input stay under device settings. A setlist orders named cues that reference presets by ID. Cue names are free text so performers can list material outside the app. Key and tempo come from the preset's backing settings.

Open performance under `/studio/performance/:id`, within the route prefix already covered by the offline worker. The session reads the setlist and its presets together and freezes that snapshot until exit. Preflight checks the selected MIDI connection, browser audio state, and completeness of the saved copy for the running build. The piano lets the performer check the actual sound. These checks provide status and guidance. The performer chooses when to start.

Cue changes clear active notes, sustain and backing before applying the next preset. Backing starts only on request. Leaving performance clears sound and restores the working Studio mix. Performance cue position and transport state stay in memory. The existing JSON backup merges presets and setlists by ID and validates the preset references.

## ADR-024 · Mirror cues in a read-only external display

Open `/studio/display` from preflight or performance with a random session ID in the URL fragment. Use a versioned, same-origin BroadcastChannel for the setlist title, cue titles, position, preflight state, language and theme. The viewer entry point loads independently of the controller. MIDI, the browser audio graph and IndexedDB stay with the controller. The viewer requests a snapshot on load and receives cue changes and periodic snapshots. It clears the cue after the controller ends the session or stops updating. The viewer sends a periodic presence message so the controller can report a lost connection even when the window remains open. Reloading a viewer can reconnect to the same active session. Opening a display creates a new session ID. Nothing is saved for the display.

The browser decides whether to open a tab or window. The performer moves it to the second screen and returns focus to play. Existing focus-loss panic and MIDI gating still apply. The `/studio` route prefix covers display navigation in a downloaded build.

## ADR-025 · Evaluate local audio export from the Studio master

The Chromium browser test tapped the output sent to the audio destination and captured Studio backing with `MediaStreamAudioDestinationNode` and `MediaRecorder`. It produced a WebM/Opus clip that decoded locally with a non-silent signal. A separate test scheduled a bounded tone with `OfflineAudioContext`, encoded the samples as 16-bit WAV and decoded the file to verify its frame count, peak and silent boundaries. These tests used generated sound and requested no microphone access. [Web Audio API](https://www.w3.org/TR/webaudio-1.0/) and [MediaStream Recording](https://www.w3.org/TR/mediastream-recording/).

For a future export of what the performer hears from Zyphonia, favor a bounded capture of the browser master after the limiter. This captures synth layers, mix changes and accompaniment. The browser chooses which containers and codecs it can encode. Hardware-only sound and the physical keyboard’s contribution in Both sounds mode are outside that graph. A saved MIDI take contains input events and does not preserve mixer changes, presets or the generated backing timeline. Rendering those takes offline would require a versioned sound and timing snapshot. A 30-minute stereo render at 48 kHz alone uses about 691 MB of floating-point samples before WAV encoding, so a future offline render needs an explicit memory budget or chunked output.

This slice leaves audio export as a browser-tested design decision. A user-facing export still needs an explicit recording control, truthful file type, duration and size limits, interruption handling, and coverage on supported browsers. Live performance remains independent of export.

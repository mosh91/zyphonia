# Zyphonia

Learn music. Play freely.

Zyphonia is a local-first, MIDI-first piano learning and virtual instrument platform. Learn and Studio share a browser-based engine and support Spanish and English.

## Run locally

Use Node.js 22.13+ within Node 22, or Node 24, and pnpm 10.19.0 on your PATH. With Corepack installed, run `corepack enable` to set up the pnpm shim.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5173](http://localhost:5173). In **Learn**, try the C-major exercise. In **Studio**, choose a synth sound, then play a MIDI device or use the virtual piano. **Record MIDI** saves a take on this device when you stop. **Download MIDI** exports a standard `.mid` file. Focus a piano key to play with the computer keyboard. In **Settings**, choose the note names, theme, language, keyboard range and sound output. Preferences and completed attempts are stored by browser profile and origin.

In **Studio → Mixer**, adjust the master level and mute or level of each sound. **Layer sounds** plays both instruments together. **Split keyboard** assigns lower notes to the second instrument and starts the primary instrument at the split point. Choose a major key and tempo to loop a straight or waltz backing pattern. Mixer settings are saved on this device and included in local backups. **Stop sound** silences the keys and backing together.

In **Studio → Presets and setlists**, name and save the current mix, then build a setlist from named cues that use those presets. **Open preflight** checks browser audio, MIDI input, and whether the current app build is available offline. Play a key to check your sound, then choose **Start performance**. Use **Previous cue** and **Next cue** to change presets and **Start backing** when you want accompaniment for the active cue. **Exit performance** returns to the library. Local backups include presets and setlists.

In preflight or performance mode, choose **Open external display** to show the current and next cue in a read-only window. Move it to a second screen using your browser or system controls, then return focus to the performance window to play. Allow pop-ups for Zyphonia if the browser blocks the window.

In **Learn → Songs**, practice one of the three starter hymns or import a plain-text or ChordPro chart. Use the transposition and loop controls to rehearse a chord sequence. Use **Import MIDI** for pitched tracks, **Import ABC** for single-voice tunes, and **Import MusicXML** for parts in an uncompressed score. These imports save the original content locally and offer patient practice in sections. **Settings → Local backup** exports and restores preferences, imported songs, and completed attempts.

In **Learn → Songs → Local audio**, import a browser-playable MP3 or WAV up to 50 MiB. Use the player to seek or change speed while you practice. **Download original** saves a separate copy of a recording. Audio files stay in the current browser profile and are outside the JSON backup.

Open **Learn → Songs → Classical excerpts** to practice the openings of *Für Elise*, the C-major Prelude BWV 846, and Mozart’s C-major Sonata K. 545. The staff marks your next note as you play, and each excerpt links to the complete source edition.

In a production build, open **Learn → Songs → Repertoire catalog → Download for offline practice**. The download saves the app and its built-in repertoire for this browser profile. The catalog lists the source edition for each piece.

Open a chord chart and expand **Sync a recording or video** to attach local audio or a YouTube video. Save a timestamp for a chord and select a saved marker to jump to that passage. Local audio shows the latest marked chord as it plays.

In **Learn → Lessons → Play on the beat**, choose a tempo and play five notes after a four-beat count-in. Open **Timing calibration** to adjust for your keyboard and sound output. Each completed take shows the timing of each note and saves a score for that tempo.

In **Learn → Practice planner**, choose a 15-, 30-, 45- or 60-minute session and a focus. Follow the lesson and song links in any order. Completed attempts schedule reviews, and each review reopens the original exercise, tempo or chart transposition.

### Run with Docker

From the repository root, start the web container. Docker mounts application and workspace source files read-only and Vite watches them for hot reload.

```sh
docker compose up --build web
```

Open [localhost:5173](http://localhost:5173) in your host browser. The browser handles MIDI, audio and local storage. Edits under the web and workspace `src` directories appear without a container restart. Rebuild after changing dependencies, the Dockerfile or Vite configuration. Press Ctrl+C to stop the foreground session, or run `docker compose down` to remove the containers and their network.

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Run browser tests and any checks that start or restart the app through Docker Compose.

```sh
docker compose run --build --rm e2e
```

A native build writes the production files to `apps/web/dist`. See the [testing guide](docs/TESTING.md#local-verification) for Docker-only checks and the restart workflow.

M0 covers USB MIDI input, the virtual piano, synthesized sound and one patient-mode exercise. Physical MIDI and audio verification are pending. Follow the [Casio CT-S1 test procedure](docs/TESTING.md#manual-casio-ct-s1-usb-midi-on-macos).

See the [PRD](docs/PRD.md), [architecture](docs/ARCHITECTURE.md), [design system](docs/DESIGN_SYSTEM.md), and [roadmap](docs/ROADMAP.md). Code licensing is planned as MIT, pending confirmation of the copyright notice before publication. Musical content and third-party assets retain their own licenses.

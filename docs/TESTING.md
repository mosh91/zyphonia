# Testing strategy
Vitest: MIDI normalization, sustain, repeated notes and disconnect, pitch/chord/inversion/transposition, clock mapping, score matching, adaptive tempo, import validation, storage migrations and backup roundtrip. Fake device/clock/audio ports. Integration tests: routing without echo, sample failure fallback, audio unlock, event subscription cleanup, reconnect and panic. Playwright: onboarding, practice, local reload, locale/theme, keyboard navigation, import/export, offline reload, secondary display. axe-core checks plus manual assistive technology and contrast review. CI: frozen install, lint, typecheck, unit tests, build, e2e as configured. Never claim device tests based on mocked events.
Manual target: Casio CT-S1 via USB on Mac Chromium; Windows/Linux and other supported devices later. Verify velocity, pedal, local hardware audio, audio interface if available, latency and CPU under polyphony, background/tab changes, offline downloads, device unplug and live transitions. Document OS/browser/keyboard versions and measured results. No live-stage reliability claim until tested. Performance targets TBD based on measurements; no fabricated benchmarks.

## M3 Studio mixer verification

The browser suite checks the mixer against the Web Audio signal, exercises both layers and the split point, checks backing cleanup on Stop sound and navigation, and verifies saved preferences and the Spanish mobile controls. Physical MIDI, audible audio and live reliability are **manual and unverified**. When running the Casio procedure, enable layers and use the sustain pedal on both sounds, then switch to split and play on both sides of the boundary. Start backing while playing, try Stop sound during a sustained chord, and repeat while changing tabs and disconnecting the MIDI device. Confirm disconnect releases that input’s voices and that Stop sound clears the independent backing.

## M3 performance verification

Browser tests cover cue ordering, reference checks, backup restore, Spanish mobile accessibility, cue transitions and panic against the Web Audio signal, and offline reload of a production setlist. To check physical performance manually, save two presets with different sounds, open their preflight and play through the intended speakers or headphones. Hold a chord and the pedal while changing cues. Verify silence until a fresh note attack, restart backing, and verify Stop sound. Repeat with a MIDI disconnect and reconnect. Record device and browser details and listen for any pops, stuck notes or timing problems. **Manual physical playback and live reliability remain unverified.**

## M3 external display and audio export evaluation

The browser suite covers popup denial and retry, viewer reload and closure, stale cue recovery, performance exit, and opening the display from a production build while offline. The export probes check an actual WebM/Opus capture of Studio backing and an independent offline PCM/WAV round trip in the Compose Chromium build. [Audio export decision](DECISIONS.md#adr-025--evaluate-local-audio-export-from-the-studio-master)

For manual display verification, open the window during preflight and move it to a physical second monitor. Return focus to the performance window and test MIDI with backing. Confirm both windows show the right cue after advancing. Test Stop sound, display closure and reopening, and physical cable disconnect and reconnect. Confirm that moving focus away clears audio and returning focus lets you play fresh notes. Record the browser, OS, display configuration and observations. **Physical dual-display use, audible playback and stage reliability remain unverified.**

## Local verification

Use Docker Compose for tests that start or restart Zyphonia. Run the browser suite from the repository root. The `e2e` container starts its own Vite instance and runs Chromium without publishing a port. It can run alongside the interactive `web` container.

```sh
docker compose run --build --rm e2e
```

To run lint, typechecking, unit and integration tests, and the production build in Docker too, run these checks in a disposable `web` container.

```sh
docker compose run --build --rm web sh -ec 'pnpm lint && pnpm typecheck && pnpm test && pnpm build'
```

For an interactive test, start `web` and open [localhost:5173](http://localhost:5173) in the host browser.

```sh
docker compose up --build --wait web
```

When the test calls for an app restart, restart the container and wait for Vite to respond before reloading the same page. Keep the browser profile, hostname and port the same when checking saved data. The running web service watches bind-mounted source directories. Rebuild for dependency, container or Vite configuration changes.

```sh
docker compose restart web
docker compose up --wait web
```

## Manual Casio CT-S1 USB MIDI on macOS

**Status: pending.** The browser suite exercises simulated MIDI, and physical USB, speakers, headphones, pedal and latency remain unverified.

1. Check macOS compatibility on the [Casio CT-S1 support page](https://support.casio.com/global/en/emi/manual/CT-S1/). With the Casio powered off, connect its rear **USB TO HOST** Micro-B port to the Mac using a USB data cable. On a USB-C Mac, use a USB-C-to-USB-A data adapter with a USB-A-to-Micro-B data cable. Plug a compatible sustain pedal into the rear **PEDAL** jack, then power on the Casio. If macOS asks to allow the accessory, unlock the Mac and choose **Allow**. See the [Casio guide, EN-11 and EN-62–63](https://www.casio.com/content/dam/casio/global/support/manuals/electronic-musical-instruments/pdf/008-en/c/CTS1_usersguide_EN.pdf#page=64) and [Apple’s USB accessory instructions](https://support.apple.com/en-us/102282).
2. Open **Audio MIDI Setup** from Applications → Utilities, then choose **Window → Show MIDI Studio**. Verify the Casio appears. If it is missing, click **Rescan MIDI** and check the cable, adapter and power before continuing. See [Apple’s MIDI Studio instructions](https://support.apple.com/en-us/guide/audio-midi-setup/amsd0b13f5d9/mac).
3. From the repository root, run `docker compose up --build --wait web`. Open [localhost:5173](http://localhost:5173) in Chrome. Go to **Studio**, choose **Connect MIDI**, allow MIDI access, and select **CASIO USB-MIDI** from the input list if necessary. Check for **MIDI connected** and **Sound on**. If sound did not start, click **Enable sound** again.
4. In **Settings → Sound output**, select **Zyphonia synth**. Hold the Casio’s **FUNCTION** button and press **F♯2** (the third black key from the left) until the low confirmation tone indicates Local Control is off. Release **FUNCTION**. Return to **Studio**. Set a comfortable Mac volume. Play middle C softly and then firmly, checking for **C4**, changing velocity values and different synth levels. Hold C4, E4 and G4 and verify you hear a chord. Release the notes and check that the indicators clear.
5. Hold the pedal, play and release middle C, and check **Sustain on** and a dashed piano key. Release the pedal and check **Sustain off**, the cleared indicator and the synth release. If the pedal has been reassigned, hold **FUNCTION** and press **F6** repeatedly to cycle to the one-tone **Pedal sustain** setting. Refer to the [Casio guide, EN-49 and EN-54–55](https://www.casio.com/content/dam/casio/global/support/manuals/electronic-musical-instruments/pdf/008-en/c/CTS1_usersguide_EN.pdf#page=56).
6. Hold a note with the pedal down and unplug USB. Confirm the app reports the disconnect and clears its notes, pedal and sound. Release the physical keys and pedal, reconnect, and check that the input resumes. While holding a fresh note, click **Stop sound** and verify the browser synth stops and clears. Play again. Repeat once while switching browser tabs to check cleanup on focus loss.
7. Go to **Learn**, click **Start exercise**, then play and release **C4**, **E4** and **G4** individually. Hold all three together. Check **Exercise complete** and **100% pitch accuracy**, then reload the same URL and verify **Last result: 100% pitch accuracy**.
8. Restore Casio Local Control with **FUNCTION + F♯2** and listen for the high tone. Verify **Keyboard sound only** produces Casio sound with a silent Mac synth, then **Both sounds** plays through both. Record macOS and Chrome versions, hardware variant, cable, pedal, output device, and any latency, stuck-note or polyphony observations.

If Chrome denies MIDI permission, allow it for the local site in its site settings and select **Retry MIDI**. USB MIDI carries key and pedal messages. Zyphonia generates its own sound through the Mac’s selected audio output.

## M1 checks

The Docker browser suite covers importing and transposing a chart, finishing the song with the virtual piano, looping a chord, starting and silencing the metronome, drawing treble notation, switching chord inversion, opening the starter hymns in Spanish, and restoring a backup in a fresh browser profile. It also exercises the version 1 to 2 database migration with an existing result and preferences. The suite includes axe checks. Physical MIDI, real-world latency and external audio output remain in the manual M0 procedure.

## M2 timed practice checks

The timing tests exercise early, late, wrong, extra and missing attacks, matching boundaries and calibration with duplicate or insufficient taps. Docker browser tests cover a five-note take, a result after reload, panic, hardware-only calibration, and the Spanish piano roll at mobile width with reduced motion and axe, and a count-in that keeps the five touch targets and stop control visible after resizing.

Physical timing remains unverified. With the Casio connected, open **Learn → Play on the beat**, calibrate using the Casio and the chosen output, then play the exercise at two tempos. Compare the click, visual cue and per-note feedback. Disconnect during a take and confirm that the incomplete take has no saved score. Record the device, audio route, browser, measured offset and observations alongside the M0 hardware results.

## M2 planner checks

The unit suite covers minute allocation for every session length and emphasis, the mastery threshold, early and same-day repeats, the fourteen-day cap, calendar boundaries and backup compatibility. Docker browser tests follow a lesson through two practice days, confirm that session choices survive reload, open restored chart and tempo reviews, and check Spanish controls, keyboard navigation and accessibility at phone width.

## M2 local MIDI checks

Unit fixtures cover running status, percussion, simultaneous attacks, truncated tracks, invalid lengths and unsupported files. The Docker browser suite rejects a damaged import, saves and rehearses a valid local melody, then reopens the saved section through spaced reviews.

## M2 local ABC checks

Unit fixtures verify octave marks, major and minor key signatures, measure accidentals, rests, chords, unsupported syntax and backup validation. Docker browser checks reject an unsupported tune, import a playable tune, complete it with the virtual piano and reopen the saved result through spaced reviews.

## M2 local MusicXML checks

Unit fixtures cover named parts, chord onsets, multi-voice cursor changes, tie continuations, invalid durations and unsupported score features. Docker browser checks cover custom document declaration rejection, importing a standard partwise score, completing the second part, reopening its review, exporting the original source and restoring the backup. The practice screen also runs through axe.

## M2 local audio checks

Unit tests validate MP3 and WAV signature handling. The Docker browser test uses a generated WAV to cover rejecting a damaged file, saving and reopening a valid recording, seeking, speed changes, stopping audio, downloading the original bytes and confirmed removal. The player is checked with axe at mobile width. Physical audio output remains unverified.

## M2 media marker checks

Unit tests cover cue ordering, seek boundaries, YouTube links and backup validation. Docker Chromium tests attach local audio, persist and reload a cue, check its seek time, reject out-of-order cues, and run axe at mobile width. The YouTube test intercepts the iframe request to verify that it is only sent after a user action and contains the intended start time. Live YouTube playback and physical audio output remain manual and unverified.

## M2 classical excerpt checks

Unit tests verify the playable pitch sequences and written measure lengths. Docker browser checks render all three excerpts with their source links, follow the active staff note through Für Elise on mobile, and verify that the result reopens from spaced reviews. The practice screen runs through axe at mobile width.

## M2 catalog and offline checks

The Docker browser suite runs Vite preview on a second loopback port after building the app. Tests confirm the catalog’s six source links, start a fresh browser tab with the network disabled, open the catalog and both types of repertoire, and render the score using the saved font and JavaScript. They also cover removal, a failed refresh that preserves the previous copy, and incomplete cache detection. The offline catalog is checked with axe at mobile width.

## M2 Studio and Docker hot reload checks

Unit and integration tests cover instrument manifest resolution, router input capture, MIDI channel and velocity preservation, held notes, pedal cleanup and backup validation. Docker Chromium records a take, checks the instrument choice after reload, exports and reimports the MIDI file and verifies confirmed removal. Physical MIDI and audio remain pending manual verification.

For hot reload, start the Docker web service with the normal startup command. Open Studio in a browser, edit a Studio React component under `apps/web/src` and observe the updated page in the existing tab. Check that the container remains running. The isolated Docker Chromium check verified a Vite WebSocket update and an unchanged page navigation timestamp.

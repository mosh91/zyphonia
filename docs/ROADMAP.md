# Roadmap

The milestones define priorities. Each completed item needs a working flow, relevant tests, accessible controls and documented limits.

## M0 · Play a note and complete an exercise

- [x] Workspace scaffold, design tokens and Learn, Studio and Settings shell.
- [x] MIDI permissions and input selection, virtual keyboard, adjustable range and browser synth.
- [x] Patient-mode C-major note and chord exercise.
- [x] Browser persistence for preferences and completed attempts, verified after reload.
- [x] Automated unit, integration and browser tests runnable locally in Docker.
- [ ] Run the automated checks in CI.
- [ ] Complete the physical Casio CT-S1 acceptance test. [Manual test procedure](TESTING.md#manual-casio-ct-s1-usb-midi-on-macos)

## M1 · Learn the basics and practice a song

February 2027 remains the repertoire practice target. The initial charts are available in Learn → Songs.

### Repertoire

- [x] Add starter chord charts for *Sublime Gracia*, *Santo, Santo, Santo*, and *Castillo Fuerte es Nuestro Dios*. [Source editions](LICENSE_PLAN.md#m1-starter-repertoire-and-dependencies)
- [x] Import plain text or ChordPro with a preview and validation warnings.
- [x] Transpose the chord symbols while preserving the original.
- [x] Practice a song in patient mode with the shared keyboard.

### Lessons and practice tools

- [x] Add basic lessons for keyboard fundamentals, chords and treble reading.
- [x] Add an optional introductory diagnostic with lesson suggestions.
- [x] Explore chords and their inversions on the piano.
- [x] Add a browser metronome and repeatable chord ranges.
- [x] Show basic treble staff notation with a text equivalent.
- [x] Export and restore a local backup.

## M2 · Add timed and offline practice

### Timed practice and review

- [x] Play the five-note keyboard lesson against a steady beat with a count-in, per-note timing feedback and a locally saved score for each tempo.
- [x] Calibrate input timing with taps and retain the offset on the current device.
- [x] Follow the lesson on a piano roll with beat numbers, note names and a text equivalent.
- [x] Plan a 15-, 30-, 45- or 60-minute session and reopen completed exercises when their spaced reviews are due.

### Repertoire, offline access and Studio

- [x] Import local MIDI files and practice pitched tracks by section in patient mode.
- [x] Import single-voice ABC tunes and practice them by section in patient mode.
- [x] Import uncompressed partwise MusicXML and practice individual parts in patient mode.
- [x] Import local MP3 and WAV recordings with seeking, playback speed and original-file downloads.
- [x] Sync chord charts manually with local recordings and opt-in YouTube embeds using timestamp markers.
- [x] Add playable score-led opening excerpts for Para Elisa, Preludio en Do mayor BWV 846, and Sonata para piano en Do mayor K. 545.
- [x] List six licensed repertoire entries and offer a verified offline download with refresh and removal.
- [x] Select built-in synth sounds defined by versioned instrument manifests.
- [x] Record, save and export Studio MIDI takes.

## M3 · Extend Studio for performance

- [x] Mix two synth sounds with independent level and mute, layer the sounds or split the keyboard, and play transposable straight and waltz backing patterns.
- [x] Save named Studio presets, order cues in setlists, and play in a focused performance view with sound, MIDI and offline preflight.
- [x] Mirror setlist cues in a read-only external display and evaluate browser audio capture and offline WAV rendering. [Audio export decision](DECISIONS.md#adr-025--evaluate-local-audio-export-from-the-studio-master)
- [ ] Validate reliability before live use.

## M4 · Add optional sync and sharing

- [ ] Add optional Supabase sync and share links with authorization and licensing safeguards.
- [ ] Evaluate optional local audio analysis.
- [ ] Revisit a separate app origin after designing data migration.

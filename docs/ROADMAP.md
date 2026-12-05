# Roadmap (proposed priorities)
M0 vertical slice: scaffold, design tokens, app shell, MIDI permission/device selector, keyboard range, synth, patient-mode note/chord exercise, persistence, tests. Definition of done: real device test by user, simulated test CI, reload retains progress. No full Studio.
M1 useful learning: basic lessons, optional diagnostic foundation, chord explorer, text/ChordPro import, transposition, simple song practice, metronome, loops, basic notation, backup. Prioritize user's two or three chosen songs for February 2027; goal not guaranteed schedule.
M2 richer learning: timed mode and calibration, piano roll, spaced reviews, practice planner, MIDI/ABC/MusicXML, local audio and manual sync incl. YouTube, public licensed catalog, offline downloads, instrument manifests, MIDI recording.
M3 Studio: mixer, layers/split, patterns/backing, presets/setlists, performance mode, external display and preflight, audio export when feasible. Validate reliability before live use.
M4 optional cloud: Supabase sync and share links with authorization and licensing safeguards; optional local audio analysis; consider app split only with migration.
Every milestone must have working tests, documented limitations and accessible UI. No calendar commitment. Defer speculative features rather than block learning.

M0 implementation is in the workspace. The physical Casio acceptance test is tracked in [Testing](TESTING.md#manual-casio-ct-s1-usb-midi-on-macos).

# Content schema (draft v1)
Use Zod validation and versioned JSON. Entities: Lesson {id,version,title translations,level,skills,prerequisites,exercises,license}; Exercise {id,mode,expectedEvents,matchPolicy,tempo,hand,fingering?,scoringPolicy}; Song {id,title,source,license?,originalKey,sections,chords,score?,tempoMap?,mediaRef?,timeline?}; InstrumentManifest {id,version,name,kind,samples?,synthConfig?,license,attribution,sourceUrl}; Setlist {id,title,entries:[songId,presetId,key,tempo]}. IDs stable; timestamps ISO UTC for records, beats/ticks for music, seconds for media markers.
Canonical representation keeps pitch MIDI number plus optional notation spelling, onset/duration in ticks, track/voice/channel, tempo/time-signature map. Preserve originals, derived arrangements and provenance. No assumption every input is losslessly convertible.
Import text/ChordPro with preview and ambiguous-line warnings; MIDI via @tonejs/midi; MusicXML via dedicated parsing plus OSMD display; ABC via abcjs; local audio via Web Audio; YouTube official embed with manual markers, no extraction. Validate file sizes, schema, URLs, decompression bounds and render escaped lyrics; reject executable content. Preserve original song when simplifying. Transpose symbolic content; no audio/video pitch shifting initially.
Catalog: public-domain or explicitly licensed compositions, editions, arrangements, lyrics and recordings verified separately. Community submissions via PR review. Personal imports private by default. External samples must allow use and CORS; offline redistribution rights separate. Manifest URLs illustrative until verified.

## M1 chord charts

Local imports accept UTF-8 plain text chord rows or ChordPro chords in brackets. The parser supports American and Latin roots, sharps/flats, common triads and extensions, slash basses, title/key and basic section directives. A preview identifies unsupported symbols, unsupported directives and mixed lines that may need brackets. Source input is bounded to 32,768 characters, 256 lines and 128 recognized chord events. Source text is stored verbatim and shown as text. Transposition derives chord symbols and practice targets from it each time.

Starter charts contain chord changes for one verse. They use simplified voicings and leave out lyrics, melody and timing. See the [source editions](LICENSE_PLAN.md#m1-starter-repertoire-and-dependencies).

## M2 Standard MIDI File import

The reader accepts format 0 and 1 Standard MIDI Files with positive ticks-per-quarter timing, up to 64 tracks, 512 KiB and 4,096 distinct pitched onsets per track. Track numbers follow the file. Channel 10 percussion and zero-velocity note-ons are excluded from practice. Simultaneous pitched attacks within a track form one step, with duplicate pitches collapsed. Tracks with chords wider than ten notes are unavailable for practice. Each playable track is divided into sections of up to 32 steps.

The importer preserves the original file. Patient practice uses pitch and onset order. Playback, duration scoring, timbre, tempo changes and cross-track synchronization are outside this slice. The binary reader validates track boundaries, event lengths and running status. It skips metadata and system-exclusive payloads without executing or sending them. See the [International MIDI Association format specification](https://midimusic.github.io/tech/midispec.html).

## M2 ABC import

The ABC reader accepts a single tune with one implicit voice and a `K:` field. It supports major or minor keys and `K:none`, octave marks, measure accidentals, notes, rests, simple bracketed chords and note lengths. It preserves the source and extracts ordered pitch groups for patient practice. The reader interprets accidentals across octaves until the next bar, following the [ABC 2.1 standard](https://abcnotation.com/wiki/abc%3Astandard%3Av2.1/#accidental_directives).

The limit is 32,768 characters, 4,096 steps and ten notes per chord. Multiple tunes, voice declarations, ties, repeats, grace notes, tuplets, key changes and playback directives are rejected. Rests and lengths retain their place in the source. Patient practice only scores the pitches in order.

## M2 MusicXML import

The importer accepts UTF-8, uncompressed partwise `.musicxml` and `.xml` scores up to 512 KiB. Scores can have up to 64 parts and 4,096 pitched onsets per part. It extracts notes in written measure order, combines simultaneous attacks across voices within a part and skips tied continuations marked for playback. Rests, unpitched notes, cue notes and grace notes do not become practice targets. A part with a chord wider than ten notes is unavailable for practice.

The reader follows [MusicXML 4.0 partwise score structure and note timing](https://www.w3.org/2021/06/musicxml40/tutorial/midi-compatible-part/). It accepts standard MIDI pitches. Compressed and timewise scores, transposing instruments, fractional alterations and divisions changes after events within a measure are outside this slice. Practice follows the written measures once. Repeats and navigation markings are preserved in the source, while practice uses the order in the file. Staff rendering and timed playback are separate work.

## M2 local audio import

The audio library accepts MP3 and RIFF/WAVE files up to 50 MiB each. It checks the file signature and asks the browser to load metadata before saving. The browser must report a finite positive duration for the selected encoding. Recognizing a header does not guarantee that a browser can play the whole file.

Playback uses a local browser media URL. The player supports seeking and speed changes from 0.5× to 1.5× with the browser's pitch preservation. Users can download the original bytes or remove a recording from the library. See the [HTML media specification](https://html.spec.whatwg.org/multipage/media.html).

## M2 chord-chart media markers

Chord markers refer to the full chart in the original key. Each chord can have one timestamp. Markers must increase with chord order and fit the recording duration. Local markers can use fractional seconds and support current-time capture. YouTube markers use whole seconds and cue the official embedded player near the specified time. The player seeks to a nearby keyframe. Live chord tracking is available with local audio. See [YouTube embedded player parameters](https://developers.google.com/youtube/player_parameters#start).

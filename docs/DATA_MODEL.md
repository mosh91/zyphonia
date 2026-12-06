# Data model
IndexedDB via Dexie; one app origin. Proposed stores (primary key id unless noted): settings(key), instruments, presets, songs, arrangements, setlists, recordings, attempts, skillProgress(skillId), practiceSessions, downloadMetadata, schemaMetadata. Store createdAt/updatedAt and schema version; use stable UUIDs. Blob store for user audio when supported and quota permits; Cache Storage for remote downloadable samples and app resources. Metadata must verify bytes actually available before showing offline-ready.
Repository interfaces async, with local implementations; optional remote adapters later. Preserve user data in migrations and test old version fixtures. Storage persistence request is best-effort; browser eviction, clearing data, profile/device/origin changes can lose access. Show storage estimates, errors, deletion controls and backup reminders.
Backup v1: versioned JSON or ZIP manifest plus structured data, MIDI recordings and instrument references; explicitly report omitted audio/sample binaries and unavailable URLs. No claim that metadata-only backup restores offline media. User may separately retain original media. Import preview, schema validation, conflict strategy (skip/replace/duplicate), atomic write where practical. Exclude secrets and auth tokens.
Cloud later: optional Supabase Auth + Postgres RLS, per-user rows, explicit sync opt-in, tombstones, revision/conflict resolution, offline queue; design and security review before enabling. No mandatory auth.

## M0 schema

Dexie schema version 1 uses two stores. `settings` has a single `preferences` record with language, theme, note naming, inclusive MIDI range, synth mode and preferred MIDI input ID. `attempts` stores the attempt ID, exercise ID, exercise version, completion time in ISO UTC, wrong-note count and pitch accuracy. A compound index returns the latest completed result for the current version of each exercise. The browser's storage permissions, profile and origin determine availability.

## M1 schema and backup

Dexie schema version 2 adds the `songs` store with stable ID, title, creation time and original chart source. Version 1 settings and attempts are retained. Song attempts identify the song and transposition so scores for different transpositions do not collide. Repeating a selected section does not record a full-song attempt.

The JSON backup includes preferences, imported charts and completed attempts. Built-in charts ship with the app. Device identifiers, live practice position and audio are outside the format. The app validates the version and contents before showing a preview. Restore applies preferences and adds song and attempt IDs that are absent in the destination, in one transaction. Existing records with the same ID stay in place. A backup is limited to 16 MiB.

## M2 timing

Preferences include a signed timing offset in milliseconds, defaulting to zero for existing profiles. Like the MIDI input identifier, calibration stays with the device when restoring a portable backup. Completed timed attempts use separate exercise IDs for each tempo, with the version identifying the scoring policy. The backup includes their overall score and error count. Per-beat feedback is shown for the current take. Stopped takes and calibration runs do not create attempts.

## M2 practice plans

The preferences record can store a session length and focus. Existing profiles start with 30 balanced minutes. JSON backups include both choices. Restoring a backup created before the planner preserves the current plan preferences.

Review dates and daily completion are computed from supported, version-matched attempts in local calendar days. Restoring or merging attempts rebuilds the same schedule from the merged history in the device's current time zone. The planner omits reviews for missing charts and unsupported exercise versions.

## M2 local MIDI

MIDI entries share the songs store and have a MIDI discriminator. Their source field stores the original file as hexadecimal text. Current backups preserve these entries and validate them before restoring. Backups without MIDI entries remain compatible with earlier readers. Editions with MIDI import are required to restore backups containing MIDI entries. Completed MIDI sections use an exercise ID with the song ID, track and section, so a review can reopen the same material.

## M2 local ABC

ABC songs store the original text in the songs store with an ABC discriminator. The current backup reader revalidates the text before restoring it. ABC attempts identify the song and practice section so that spaced reviews reopen the original section.

## M2 local MusicXML

MusicXML songs store the original text and a MusicXML discriminator in the songs store. Backup restore validates the source again. A completed attempt identifies the score, part and section so its review reopens the same part and section.

## M2 local audio

IndexedDB schema version 3 adds the audio library. Each record stores an ID, display title, original filename, creation time, duration and original audio blob. The browser manages storage quota by origin and profile. The JSON backup excludes audio records and blobs. Users can download the original file from the library and import it on another device.

## M2 media timelines

IndexedDB schema version 4 adds one timeline per chord chart. It stores a local recording ID or a validated YouTube video ID and ordered chord indices with timestamps in seconds. Source changes clear markers. If local audio is missing after a restore, reimport it and reattach it to recover the markers when all timestamps fit. Backups preserve timeline metadata and merge timelines with missing chart IDs. The recording itself is downloaded separately.

## M2 offline download

The catalog offers one optional download containing the application and its six built-in repertoire entries. They share JavaScript and font bundles. Cache Storage holds the verified production files and a pointer to the complete copy. A failed download preserves the previous copy. The status check verifies that each cached file still exists and a worker is active. Removing the download clears the app’s offline cache files. IndexedDB continues to hold settings, imports and attempts independently.

## M2 instrument and MIDI take storage

Schema version 5 adds `midiTakes` and stores the selected built-in instrument ID in preferences. Older profiles default to Triangle keys. Each take has a stable ID, a UTC completion timestamp and a bounded list of timestamped MIDI channel messages. Backup validation checks message types, byte ranges and timestamp order. Backups preserve instrument choice and merge MIDI takes by missing ID.

## M3 Studio mixer

Preferences include the keyboard mode, split note, second instrument, master level, channel levels and mutes, and backing pattern, key and tempo. IndexedDB keeps the existing settings store and schema version. Older profiles get a single sound, a C4 split point and straight backing in C major at 96 BPM. New backups include the validated mix. Restoring an older backup preserves the current mix. Backing playback starts only after a user gesture.

## M3 presets and setlists

Schema version 6 adds `presets` and `setlists`, indexed by stable IDs and the most recent edit timestamp. A preset stores a title, instrument ID and mix. A setlist stores a title and up to 50 ordered cues with stable IDs, titles and preset references. IndexedDB transactions check references when saving a setlist or removing a preset. A referenced preset can be removed after its cues are reassigned or deleted.

Version 1 JSON backups can include both collections. Export includes each preset a setlist needs. Restore adds missing IDs and keeps the existing records when IDs match. Restoring a backup created before the performance library preserves the destination library. The setlist and preset snapshot, active cue and preflight results stay in memory.

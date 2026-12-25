# My schedule: class schedule import (FR-26, FR-27)

**Status: later.** Requested by the developer on Dec 24, 2026, to be built after the new map. Nothing is built yet.

A student adds a screenshot or PDF of their class schedule. The phone reads it, and the map shows their class buildings for the day. It takes the place of the "Building colors" switch that was proposed first.

## What it does

1. **Import.** "Import my class schedule" ("Stays on your phone") is a row in the "Show on the map" sheet, taken from the approved Filter screen. The student chooses a screenshot, chooses a PDF, or types their classes.
2. **Check.** "Check your classes" lists what was found: class, days, time, building and room. Where the building couldn't be read, it says so and the student picks it. Never guess a building.
3. **See the day.** Class buildings take their class's color, with a number in order of the day, the time and the room. The rest of campus fades. Color is never the only clue.
4. **Switch.** The row becomes "My schedule", with Monday to Friday. Turning it off brings back the normal map.
5. Tapping a class building opens its normal sheet with the class on it.

The student can change or remove their schedule at any time.

## Rules

- **No backend.** Reading, matching and storing all happen on the phone, and work offline.
- Keep only class names, days, times, buildings and rooms. Never keep the file or a copy of its text, and never read out or store a name or student ID.
- Never log any of it (rule 4).

## How

| Part | With | In Expo Go |
| --- | --- | --- |
| Choose a file | `expo-image-picker`, `expo-document-picker` | Yes |
| Read words and where they are | A small native module of our own: Apple Vision and PDFKit; ML Kit (`com.google.mlkit:text-recognition`, the bundled one) and `PdfRenderer` on Android. PDF pages become pictures first | No, needs a development build |
| Find the classes | Our own TypeScript with tests, using positions to rebuild rows and columns | Yes |
| Save | AsyncStorage | Yes |

Looked at on Dec 24, 2026: `expo-ocr-kit` 0.1.4 gives positions but is very new and has no PDFs. `expo-text-extractor` and `expo-pdf-text-extract` give text without positions, which mixes up a weekly grid. Ask before adding any of these.

Order: the class finder and its tests, then the screens with typed classes, then the native reader, then the map.

## Needed first

- A real UTA schedule, as a screenshot and a PDF, with the name and student ID covered. **Keep it out of this public repo.** Tests use made-up classes in the same layout.
- Short codes for the named buildings that have none: 71 of 91 have one. Academic Buildings A and B, and Engineering Research South A, B and C, are among the missing.
- Whether ML Kit sends Google usage statistics. "Nothing leaves your phone" must be true before the app says it.
- The app IDs, for a development build.

## Done when

- A list and a weekly grid both give the right classes, including letters misread as digits, and classes that are online or have no room yet.
- A building that can't be read is always asked about.
- It works in airplane mode, and the import file is gone afterwards.
- VoiceOver and TalkBack can import, check and change the day.

# My schedule: class schedule import (FR-26, FR-27)

**Status: started Dec 28, 2026**, on `schedule-import`. Requested by the developer on Dec 24. The class finder (`lib/schedule.ts`) is written and tested with made-up classes in layouts that student systems usually print. It hasn't seen a real UTA schedule. The reader (`modules/text-reader`) was written Dec 29 and hasn't run on a phone yet. The screens and the map were written Dec 30, on `schedule-screens`, and seen only in a desktop browser with a stand-in reader.

A student adds a screenshot or PDF of their class schedule. The phone reads it, and the map shows their class buildings for the day. It takes the place of the "Building colors" switch that was proposed first.

## What it does

1. **Import.** "Import my class schedule" ("Stays on your phone") is a row in the "Show on the map" sheet, taken from the approved Filter screen. The student chooses a screenshot, chooses a PDF, or types their classes.
2. **Check.** "Check your classes" lists what was found: class, days, time, building and room. Where the building couldn't be read, it says so and the student picks it. Never guess a building.
3. **See the day.** Class buildings take their class's color, with a number in order of the day, the time and the room. The rest of campus fades. Color is never the only clue.
4. **Switch.** The row becomes "My schedule", with Monday to Friday. Turning it off brings back the normal map.
5. Tapping a class building opens its normal sheet with the class on it.

The student can change or remove their schedule at any time.

## Screens

"Class schedule import wireframes", the developer's artifact, reviewed Dec 28, 2026 after their own changes. It replaces the row on the approved Filter screen. The classes and rooms on it are made up.

| Screen | What it adds |
| --- | --- |
| Map layers | "Import my class schedule", first in the "Show on the map" sheet |
| Add your classes | Choose a screenshot, choose a PDF, or type them in. The privacy line has no lock icon |
| Check your classes | What couldn't be read is asked at the top, then the classes, "Add a class" and "Show on the map" |
| My schedule | The day's buildings in color, numbered, with time and room. Mon to Fri above the search box, and Sat only with a Saturday class. The map moves to fit the day |
| A class building | The normal building sheet, with the class at the top |
| Class | Type, change or remove one: class, days, start, end, building, room (optional), online |
| Choose the building | Search by name or code, or "I don't know yet" |
| No classes found | Choose another file, or type them in |
| Map layers, with a schedule | "My schedule" with a switch, and "Change my classes" starting at the left edge |

- While My schedule is on, only closures and class buildings show. Parking lots and study spots come back when it's off.
- **Added while building, not on the wireframes:** "Remove my schedule" under the classes; "When is …?" for missing days or times; a note above the day buttons when a class that day isn't on the map; markers that show only their number when there's no space for the time; messages for a locked PDF and a file that won't open; on Android, a sentence saying that Google's reader sends usage data.
- Times are typed, with an AM/PM button, since a time picker would need another dependency. Without AM or PM, the app picks the likely one.
- A second import adds to the classes already there. Two imports of the same schedule give each class twice.
- **Walk, Ride and Drive:** use the app's own building sheet (`ModeButtons`), not the buttons drawn on the wireframe. The developer asked for these to match the latest design: nothing is picked at first, the picked one shows only its icon, and then Directions appears.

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

The reader gives each word its place, in pixels for a picture and in the page's own points for a PDF. A word is as tall as the tallest in its line, since a "-" alone would look like a tiny line. Its limits are in `Settings.schedule`. ML Kit adds about 11 MB, uncompressed, to a 64-bit Android phone. `expo-document-picker` was added Dec 29, with the developer's OK. The reader test that was on the layers sheet is gone now that the real screens exist.

**Try on both phones:** a normal screenshot, a long scrolling one, a photo of a screen, a PDF, a PDF with a password (`file_locked`), and a file that is neither (`file_unreadable`).

Order: the class finder and its tests, then the screens with typed classes, then the native reader, then the map.

## Needed first

- A real UTA schedule, as a screenshot and a PDF, with the name and student ID covered. **Keep it out of this public repo.** Tests use made-up classes in the same layout.
- Short codes for the named buildings that have none: 71 of 91 have one. Academic Buildings A and B, and Engineering Research South A, B and C, are among the missing. UTA's own building and room lists don't settle them (looked at Dec 30, 2026): GACB, SWCA and SWCB may be the Academic Buildings, but nothing says so clearly. Until someone knows, the app asks. University Hall is also printed as UIH, which the app now knows.
- ML Kit does send Google usage data, such as the phone model, but not the picture or its text. The developer accepts that (Dec 28, 2026) and wants it in the terms, so on Android never say "nothing leaves your phone".
- The app IDs, for a development build.

## Done when

- A list and a weekly grid both give the right classes, including letters misread as digits, and classes that are online or have no room yet.
- A building that can't be read is always asked about.
- It works in airplane mode, and the import file is gone afterwards.
- VoiceOver and TalkBack can import, check and change the day.

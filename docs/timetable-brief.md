# Sprint 4 brief: class timetable, view only

Build the ดูตารางเรียน page. Read `AGENTS.md` first; its rules apply.

## Design

Figma file `pCh5kIs0qlV3riC7T2F4DC`, section `428:1813`. Use these frames:

| Frame       | Shows                                                    |
| ----------- | -------------------------------------------------------- |
| M16 / D16   | Timetable, phone and desktop                             |
| M16b / D16b | Nothing picked yet                                       |
| M16c / D16c | No timetable for this choice                             |
| M16e / D16e | No Saturday class                                        |
| M16h        | Phone list view, open (slides down, about 0.3s ease-out) |
| M17 / D17   | Class details                                            |

If you cannot open Figma, stop and say so. Do not guess the design.

## In this build

- Pick programme and year. Remember the choice in the browser.
- Week grid from 08:00 to 19:00. Classes start on half hours too. A class that
  runs past 19:00 is cut with a fade and shows "ถึง hh:mm".
- Show Saturday only when there is a Saturday class.
- Phone blocks show the course code only. The room is in the details and the list.
- Phone list view: the whole week by day, as cards. Closed when the page loads.
  No slide for people who prefer reduced motion.
- Class details: code, name, room, time, colour.
- Colours: blue, orange, yellow, success, sky, as 20% tints, given in the order
  of the year's `compulsory` list and repeating after five. Every block of a
  course or module has the same colour.

Not in this build: add course, colour picking, clash warning, save as image.
Leave their buttons out.

## Getting there

The page is at `/timetable`. Add its entry to the home page (M20 / D20), the
phone menu (M20b) and the desktop navigation. Change nothing else on those.

## Data

`data/timetable-2569-2.json`, converted from the department's PDF.

- Show only a year's `compulsory` courses. An entry matches a course's `module`,
  or its `code` when it has no module.
- Courses with the same `module` are parts of one course. Show one block named
  after the module code, and list the parts in its details.
- The list is not confirmed (`compulsoryChecked: false`). Doubtful courses are
  left out. It must be editable in the JSON alone.
- `room: null` shows as ยังไม่ระบุ. `ONLINE` shows as ออนไลน์.
- Several sections of one course for the same students at the same time make one
  block. The details list each section and room.
- `cohort` on a meeting is the class group, A or B. When A and B meet at the
  same time, even if only the room differs, show two half-width blocks.
  - Phone: mark each half A or B, and run the code across the top of the pair.
  - Desktop: two normal half-width blocks, each with its own code and room.
- A and B at different times are separate blocks, each tagged A or B. No tags
  when the courses shown have only A.
- Codes are not unique: CPE393 and CPE494 each cover several courses. Identify a
  course by code and name.
- CHM103 and MIC101 (International year 2) are a choice of one, so neither is in
  `compulsory`. Do not show them.
- Ratchaburi has years 3 and 4 only.

## Build notes

- The Dockerfile build stage does not copy `data/`. Add the JSON there if the
  client imports it.
- `client/` has no tests. `npm run lint` and `npm run build` are the checks.

## Delivery

Work on the local branch `feat/timetable` in small Conventional Commits. Do not
push and do not open a pull request. Report what you built, what you checked and
anything you could not do.

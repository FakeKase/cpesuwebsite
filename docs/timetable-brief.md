# Class timetable (ดูตารางเรียน)

The page at `/timetable` shows a term's classes. It is built from
`data/timetable-2569-2.json`, converted from the department's PDF.

## Editing the course lists

A year shows only the courses in its `compulsory` list. An entry matches a
course's `module`, or its `code` when it has no module. Editing the JSON is
enough; rebuild and deploy to publish it.

The lists are not confirmed yet (`compulsoryChecked: false`). Doubtful courses
are left out. CHM103 and MIC101 (International year 2) are a choice of one, so
neither is listed.

While `compulsoryChecked` is `false`, the page says the list is not confirmed.
Set it to `true` once the lists are checked.

## Rules

- The grid runs from 08:00 to 19:00. A class that runs past 19:00 is cut with a
  fade and still shows when it ends.
- Saturday appears only when there is a Saturday class.
- Courses with the same `module` are one block named after the module code. The
  details list the parts. A row that does not cover every part names the ones
  it covers.
- Colours follow the order of the `compulsory` list and repeat after five.
  A student can give a course one of the five colours or their own. The choice
  stays in their browser (`timetable-colours` in local storage).
- `cohort` on a meeting is the class group, A or B. Groups that meet at the same
  time in the same room are one block with no tag. In different rooms they share
  the column, half each. Tags show only when the year has a group B.
- Several sections of one course at the same time make one block. The details
  list each section and room, joining sections that share a room.
- `room: null` shows as ยังไม่ระบุ, and `ONLINE` as ออนไลน์.
- Codes are reused (CPE393, CPE494), so a course is identified by code and name.
- A year with no data shows that the timetable is not announced yet.

Not built yet: adding a course, the clash warning and saving the timetable as an
image.

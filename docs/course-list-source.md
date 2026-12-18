# Official CPE Course List Source

Compiled for issue #4 (Requirements `CR-2`, `CR-3`). The structured dataset lives in [`data/courses.json`](../data/courses.json) and is imported into PostgreSQL by [`server/prisma/import-courses.js`](../server/prisma/import-courses.js).

## Official Source

- **Department curriculum portal:** <https://www.cpe.kmutt.ac.th/curriculum/>

### Curriculum Booklets Used

| Document                                             | Program                                               | Curriculum Year | Source / Link                                                                            | Notes                                                                                                                                                                                                            |
| ---------------------------------------------------- | ----------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FOE10_วศ.บ.วิศวกรรมคอมพิวเตอร์_2564.pdf`               | B.Eng. Computer Engineering (Regular)                 | 2564            | <https://www.cpe.kmutt.ac.th/curriculum/bachelor/regular-program/>                       | Compulsory and elective courses for regular program                                                                                                                                                              |
| `FOE11_วศ.บ.วิศวกรรมคอมพิวเตอร์-หลักสูตรนานาชาติ_2564.pdf` | B.Eng. Computer Engineering (International)           | 2564            | <https://www.cpe.kmutt.ac.th/curriculum/bachelor/international-program/>                 | Approved by KMUTT Council meeting #257 (6 Jan 2564)                                                                                                                                                              |
| `FOE23_วท.บ.วิทยาศาสตร์ข้อมูลสุขภาพ_2566.pdf`             | B.Sc. Health Data Science (joint with CRA)            | 2566            | <https://www.cpe.kmutt.ac.th/curriculum/bachelor/health-data-science/>                   | Approved by KMUTT Council meeting #278 (5 Oct 2565)                                                                                                                                                              |
| `Blueprint_วศ.บ.วิศวกรรมคอมพิวเตอร์-ปป.69.pdf`          | B.Eng. Computer Engineering (Regular & International) | 2569            | Obtained directly from CPE department staff                                              | Not yet published on the public department website. Shared booklet for both programs (differing only in language of instruction); Appendix ฉ (pp. 285–295) also lists the full 2564 vs. 2569 elective comparison |
| `QueenMaryKMUTT_Prospectus_Booklet_EN.pdf`           | Queen Mary–KMUTT Dual Degree (DAI)                    | 2570 (planned)  | <https://qmul.kmutt.ac.th/programmes/beng-data-and-artificial-intelligence-engineering/> | Marketing prospectus (2027–2028); contains no official course codes or course list yet. Pending official curriculum booklet                                                                                      |

### Cohort Mapping (Academic Years 2569 and 2570)

- **Academic Year 2569:**
  - **Year 4 & Year 3:** Regular (`2564`), International (`2564`), Health Data Science (`2566`), Residential College Ratchaburi (`RC` — final cohort; no additional curriculum booklet)
  - **Year 2:** Regular (`2564`), International (`2564`), Health Data Science (`2566`)
  - **Year 1:** Regular & International (`2569`), Health Data Science (`2566`)
- **Academic Year 2570 onwards:**
  - Regular & International (`2569`), plus Dual Degree DAI (pending official curriculum booklet)

## Scope & Modeling Notes

- **Courses included:** Only `CPE`-prefixed courses from the official booklets above (excludes `GEN`, `LNG`, `MTH`, `PHY`, `CHM`, `MIC`, `STA`, `PRE`, `PSHD`, etc.).
- **Format:** Official English course titles only; codes omit spaces (`CPExxx`, plus the 9 five-digit OBEM modular codes `CPExxxxx` in the 2569 curriculum: `CPE10301`–`CPE10303`, `CPE24101`–`CPE24103`, `CPE37101`–`CPE37103`).
- **Categories:** Two categories are used for now: `วิชาบังคับ` (`sortOrder: 1`) and `วิชาเลือก` (`sortOrder: 2`).
- **2564 Regular vs. International compulsory courses:** `CPE123`, `CPE343`, and `CPE404` are compulsory in the International program (`FOE11`) and do not conflict with Regular (`FOE10`), and `CPE324` is compulsory in Regular (`FOE10`) only — so all four are intentionally marked `วิชาบังคับ`.
- **`CPE371` Big Data Engineering (2564):** This is the only 2564 course whose category differs between the two programs (`วิชาเลือก` in `FOE10`, `วิชาบังคับ` in `FOE11`). It is stored as a single row under `วิชาเลือก` to match the Regular curriculum (`FOE10`), the 2569 Appendix ฉ comparison table (p. 293), and the `(code, curriculumYear)` uniqueness rule (`CR-2`, `CR-3`). Note that `CPE371` is compulsory (`วิชาบังคับ`) for 2564 International program students.
- **`CPE403` (2564):** Listed as `Work-Integrated Learning` in `FOE10` and `Work-Integrated Learning I` in `FOE11`. Stored once under `2564` as `Work-Integrated Learning`.
- **PDF discrepancies reconciled:**
  - `FOE23` (2566 HDS): `Financial Analytics` is stored as `CPE459` per its course description (p. 52); the summary table on p. 8 misprints `CPE355`.
  - `Blueprint` (2569): `CPE461` (`Business Analysis for Software Development`, pp. 53, 90, 194, 293) is misprinted as `CPE 471` on p. 118; `CPE462` (`Full-stack Web Development`, pp. 53, 90, 195, 293) is misprinted as `CPE 472` on p. 118; `CPE494` (`Special Topic IV`, pp. 54, 197, 295) is misprinted as `CPE 489` on p. 90.
- **Pre-2564 courses (e.g., 2560 `CPE342 Java Programming`):** Not covered by the current official booklets; legacy Padlet-only courses will be handled during the Padlet import (#8).

## Reused Course Codes Across Curriculum Years (CR-3)

Because course codes are reused across revisions, courses are uniquely identified by `(code, curriculumYear)`:

| Code     | 2564                                              | 2566 (HDS)                        | 2569                                           |
| -------- | ------------------------------------------------- | --------------------------------- | ---------------------------------------------- |
| `CPE101` | Engineering Exploration                           | —                                 | Computer Programming for Engineers             |
| `CPE102` | —                                                 | Computer Programming Basics       | Engineering Exploration                        |
| `CPE232` | Data Models                                       | —                                 | Principles of Programming Languages            |
| `CPE313` | Signals and Linear Systems                        | —                                 | Machine Learning                               |
| `CPE314` | Computer Networks                                 | —                                 | Artificial Intelligence                        |
| `CPE324` | Embedded Systems                                  | —                                 | Operating Systems                              |
| `CPE334` | Software Engineering                              | Software Engineering              | Software Architectures and Development         |
| `CPE342` | Machine Learning                                  | Machine Learning                  | Computer Networks                              |
| `CPE343` | Business Intelligence                             | Business Intelligence             | System Virtualization and Platform Engineering |
| `CPE353` | Search Engine and Internet Mining                 | Search Engine and Internet Mining | Text Analytics                                 |
| `CPE354` | Modeling and Simulation for Computational Science | —                                 | Deep Learning                                  |
| `CPE355` | Quantum Programming and Computing                 | —                                 | Data Security for Multimedia Communications    |
| `CPE356` | —                                                 | Data Sciences                     | Quantum Programming and Computing              |
| `CPE384` | Speech Processing                                 | Speech Processing                 | Computer Animation                             |
| `CPE401` | Computer Engineering Project I                    | —                                 | Capstone Design Project I                      |
| `CPE402` | Computer Engineering Project II                   | —                                 | Capstone Design Project II                     |

## Importing into PostgreSQL

### Local development

Validate [`data/courses.json`](../data/courses.json) without connecting to PostgreSQL:

```bash
cd server
npm run db:import-courses -- --dry-run
```

Upsert categories and courses into PostgreSQL (idempotent; safe to re-run):

```bash
cd server
npm run db:import-courses
```

### On the server (Docker)

Validate inside the `app` container without touching the database:

```bash
docker compose exec app npm --prefix server run db:import-courses -- --dry-run
```

Upsert categories and courses into the database on the server (idempotent; safe to re-run):

```bash
docker compose exec app npm --prefix server run db:import-courses
```

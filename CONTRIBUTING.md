# How we work

The product owner decides **what** and **why**. Developers decide **how** and **how long**. If a date doesn't fit, we cut scope.

## Tasks

- Every task is a GitHub issue with one owner and a "Done when" checklist.
- Milestones are sprints. The board columns are To do, In progress, Review and Done.
- Work on one issue at a time. If you're stuck for more than 2 hours, say so in Discord.

## Branches and pull requests

1. Branch from `main`, named after the issue: `12-course-search`.
2. Keep the pull request small, and write `Closes #12` in the description.
3. Get one review from someone else, then merge.
4. `main` must always work. Don't merge a pull request with a failing check; GitHub won't stop you.

## Rhythm

- **Daily, in Discord:** what's done, what's next, what's stuck.
- **End of each sprint:** a 15-minute demo of the real site, then one question: what do we change next?

## Definition of done

- Everything under "Done when" is true.
- It works on a phone.
- Someone else has reviewed it.
- It's merged and on the test site.

## Never commit

- Passwords, API keys or `.env` files.
- The raw Padlet export. It contains reviewers' names. Keep it in `data/raw/`, which git ignores.
- Anything that links a review to the person who wrote it, including the private key that unlocks identities.

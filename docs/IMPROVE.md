# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Watch list

A lesson seen once goes here, not into AGENTS.md or REVIEW.md. When the same lesson shows up in a second change, move it into the right file (step 2) and delete it from this list.

- **Review and intent.** `REVIEW.md` defines Important by behaviour, data and AGENTS.md rules only. A miss against a constraint in `intent.md` has no clear class, so the reviewer has to judge it. Seen in `dark-mode`: dark-mode text below 4.5:1, which the intent required be met. Next time, decide whether intent constraints count as Important.
- **Skip lists in tests.** A list of "known shortfalls" in a test (`frontend/src/contrast.test.ts`) lets the suite pass while a rule is broken. Each entry should also be recorded in `docs/STATUS.md`, and the intent should name it as accepted.
- **Plan prerequisites.** `dark-mode`'s plan asked for a light-mode baseline before any code changed. It was never captured, so the claim that light mode is unchanged rests on reading the CSS, not on a pixel comparison. Check that each prerequisite in the plan exists before claiming it is met.
- **Global state in tests.** A test that sets `document.documentElement.dataset.theme` must clear it in `afterEach`, not at the end of the test body, or a failing assertion leaks the attribute into later tests.
- **Review target.** On `main` with everything committed, the reviewer's diff against `main` is empty, so it reviews nothing. Seen in `multi-user`: the review ran on `main`. Next time, put the change on its feature branch before running the reviewer, or name the commit to review.
- **Subagent briefs.** `ui-check` is briefed to check the app in local mode and stop at the sign-in screen, and `STATUS.md` says so. The brief in `multi-user` asked it to sign in with the e2e account, so it ran on an expired session and reported conflicting rules. Next time, brief a subagent within its own definition and `STATUS.md`, and ask the person before changing its scope.

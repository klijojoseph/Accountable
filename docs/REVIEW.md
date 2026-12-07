# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md, the area files and plan.md:** the change does what those documents say, with nothing missing and nothing extra. The area files are the `docs/specs/` files that the change touches, as the index in spec.md lists them. The plan is the current change's `docs/changes/<branch name>/plan.md`.
- **Spec coverage:** flag any code that spec.md and the area files don't describe, so the spec is brought up to date or the code is changed. Also flag any area file the change affects but doesn't update.
- **Standards:** the change follows `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
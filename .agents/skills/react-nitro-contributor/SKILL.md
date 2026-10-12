---
name: react-nitro-contributor
description: Plan, implement, validate, and prepare PRs in margelo/react-nitro. Use for repository changes and reviews, including package boundaries and PR stacks; combine with the relevant Nitrogen, Swift/C++ interop, or core runtime skill.
---

# React Nitro contributions

Paths in this skill and its references are relative to the repository root unless
written as Markdown links.

## Locate the change

- Read the relevant package manifest and source before following an older README
  or review thread. This repository contains a fork of Nitro Modules and several
  native targets; upstream package names and layouts may differ.
- Use [the package map](references/package-map.md) when deciding which target owns
  a change. Keep a behavior change in its owner and update generated consumers
  through Nitrogen.
- Carry accepted review feedback through every affected PR in a stack. Keep an
  unapproved suggestion distinct from a requirement. Recheck the current API
  before adopting a historical workaround.

## Code and scope

- Follow the existing language and formatting conventions in the touched files.
  Use clear intermediate variables and ordinary control flow. Avoid assignment
  expressions such as `??=` when they hide initialization or mutation.
- Prefer language `switch` statements in language-dispatched APIs. Keep each
  language easy to find, including languages with identical rendering behavior.
  Feature checks and context checks inside a case are appropriate.
- Put type-specific policy on the type representation when that policy is part
  of the type's behavior. Shared emitters should not grow lists of special type
  kinds to discover it.
- Keep structural prerequisites independently reviewable. If a fix needs a new
  generated `.cpp` file, include its build integration in that change; split it
  into an earlier PR when that makes the dependent behavior easier to review.
- Check formatter scripts before running them. The root scripts format whole
  source trees; prefer formatting touched files to avoid unrelated churn.

## Validation policy

Read [validation guidance](references/validation.md) for checks matched to the
change. The maintainer's current policy is to keep new test files, test projects,
and test-only dependencies out of this repository unless the user explicitly
changes that policy for the task. Temporary verification outside the checkout is
welcome. This does not authorize deleting existing tests or vendored tests.

## Git and pull requests

- Use the user's configured Git author and committer. Do not add an AI author or
  co-author trailer.
- Inspect the worktree, remote PR state, and current base before starting. A
  merged stack needs a follow-up from current `main`; an open stack needs the
  intended predecessor. Do not revive deleted branches to keep an obsolete base.
- Preserve unrelated local edits and other active worktrees. When updating a
  published stack, use explicit branches and force-with-lease against observed
  remote heads. Do not overwrite someone else's intervening work.
- Keep each PR independently coherent: update source, regenerate its artifacts,
  and perform the checks its change needs at that point in the stack. Keep bases
  and review order consistent. After rebasing, show the actual adaptations with
  a range diff or focused before/after examples; distinguish rebase-only PRs.
- Write titles and descriptions around the final problem and resulting behavior.
  Include the validation actually run and material limitations. Omit abandoned
  approaches and conversation history unless they explain a necessary tradeoff.
- Use the Humanizer skill when available for public prose. Keep prose usable
  without that dependency: short concrete paragraphs, active verbs, no praise,
  sales language, staged contrasts, or redundant conclusions. Never use em dashes.
- A skill does not authorize posting review replies, merging, or publishing.
  Follow the user's requested scope. A request to create a PR includes committing
  and pushing its branch; it does not require an extra approval round.

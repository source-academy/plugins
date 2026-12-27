# Instructions for AI agents

## Commands

Use the scripts in `package.json`, not the tools directly. The repository is a Yarn (Plug'n'Play) workspace.

* Format: `yarn format` (Prettier; `yarn format:ci` lists unformatted files).
* Lint: `yarn lint`
* Test: `yarn test` (Vitest), e.g. `yarn vitest run src/web/e-stepper` for one package.
* Build: `yarn build`
* In a git worktree, run `yarn install` there first (the Plug'n'Play files are not in git).
* Every change to a published package needs a changeset in `.changeset/`. Never put an ignored package and a non-ignored one in the same changeset (see `ignore` in `.changeset/config.json`): the release step rejects it and nothing is deployed.

## Comments

* Write no comment by default. Add one only to say why: a constraint, a non-obvious decision, a workaround, an invariant, or a trap.
* Never say what the code already says. Never tell history: no issue or pull request numbers (a TODO is the exception, below), review findings, "used to" or "previously". That belongs in the commit message and the pull request.
* No commented-out code. Delete it; git remembers.
* A TODO links an issue: `TODO(#123): ...`. This is the one place for an issue number in a comment, because the link is what keeps the TODO from rotting. `yarn lint` fails on a TODO or FIXME without one (rule `local/todo-needs-issue`, tested by `yarn node --test eslint-rules/todo-needs-issue.test.mjs`). The older ones are listed in `eslint-suppressions.json`; when you link or delete one, run `yarn eslint src --prune-suppressions` and commit the file.
* When you change or delete code, fix or delete the comments about it.
* Documentation comments only on the exported API of a published package, one to three lines unless they state a contract. Elsewhere (the web plugins' components and helpers) a name and its types already document it.
* Leave alone when cleaning up comments: directives (`eslint-disable`, `@ts-expect-error`, `@vitest-environment` and the like), which are code, and `CHANGELOG.md` files, which the release step writes.
* To clean up existing comments, follow the guide <https://docs.sourceacademy.org/developer/comment-cleanup> (source: `app/developer/comment-cleanup.md` in the `docs` repository), with one pull request per file. Its checker is `scripts/comment-only-report.ts` in py-slang (<https://github.com/source-academy/py-slang/blob/main/scripts/comment-only-report.ts>); this repository does not install `tsx`, so run it with the one in a py-slang checkout, from the root of this repository after committing: `<path-to-py-slang>/node_modules/.bin/tsx <path-to-py-slang>/scripts/comment-only-report.ts origin/main`.

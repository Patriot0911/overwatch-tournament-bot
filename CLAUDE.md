# Project rules

These rules always apply. Each domain has its own file: read it in full only when the task touches that domain.

| Domain | Read when | Summary |
| --- | --- | --- |
| [Git](docs/rules/git.md) | Before any git operation that changes state | Never commit anything |
| [Code comments](docs/rules/code-comments.md) | Before writing or editing code | English only, and only where the code is hard to understand |

## Adding rules

- Write rules in English.
- Put each rule in the file of its domain in `docs/rules/`. Create a new file if no domain fits, and add it to the table above.
- Link to rule files with plain links, not `@` imports: imports load the whole file into every session.

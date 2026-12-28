# Localization

Files: `src/i18n/`. Languages: Ukrainian (`uk.ts`) and English (`en.ts`).

## Which language is used

| Text | Language |
| --- | --- |
| Private replies, manager panel, menus, forms | The user's Discord client: `uk`, `en-US` / `en-GB`; any other falls back to `BOT_LOCALE` |
| Messages everyone sees | `BOT_LOCALE` (`uk` by default), whoever triggered them |
| Slash command descriptions | Chosen by Discord: Ukrainian for `uk` clients, English for the rest |
| Logs, `Error.message`, config errors | English |

Not translated: command names, map and map type names, rank names (they are typed in English), JSON keys, `TNK` / `DPS` / `SUP`.

## How it works

- `t()` returns the texts of the current language. `DiscordExplorer` runs every interaction handler inside `runWithLocale`, which keeps the language in an `AsyncLocalStorage`, so views need no language argument.
- Builders of public messages wrap themselves in `inPublicLocale`. Without it a public message would take the language of whoever pressed the button.
- Call `t()` while handling an interaction, never at module level. Zod messages are functions for this reason.
- `InvalidBalancerInputError` carries an `issue` (code and values), which survives the trip from a worker thread. Handlers show `t().balancerIssue(error.issue)`.
- Without `setPublicLocale` (tests, scripts) the language is English.

## Adding a text

1. Add it to `en.ts`, then to `uk.ts`: a missing key does not compile.
2. Use the `plural` helper for counted nouns; Ukrainian has three forms.
3. For a new public message use `inPublicLocale`, and add the screen to `test/i18n/i18n.spec.ts`.

# Discord layer

Files: `src/modules/discord/`. For concrete ids see [interaction-map.md](interaction-map.md).

## Client

`discord.provider.ts` provides `DISCORD_CLIENT` with the `Guilds` and `GuildExpressions` (server emojis) intents, neither privileged: no member list, no message content. Not exported from `DiscordModule`.

## Decorators

| Decorator | Key | Handler argument |
| --- | --- | --- |
| `@Command(body)` | command name | `ChatInputCommandInteraction` |
| `@ButtonClick(prefix)` | custom id prefix | `ButtonInteraction` |
| `@ModalSubmit(prefix)` | custom id prefix | `ModalSubmitInteraction` |
| `@SelectMenu(prefix)` | custom id prefix | `AnySelectMenuInteraction`; narrow it in the handler |
| `@Autocomplete(commandName)` | command name | `AutocompleteInteraction` (unused) |
| `@OnDiscordEvent(event)` | event name | event arguments |

## Routing

- `discord.explorer.ts` scans every provider and fills one map per interaction type.
- Custom id format is `<prefix>:<argument>`. The prefix is everything before the **last** colon, so an id must always end with `:<argument>`, and the argument cannot contain a colon.
- Two handlers with the same key: the last one silently wins.
- An unknown id is ignored without a log or reply.
- An error in an interaction handler is logged and the user gets a private generic message (`interaction-error.ts`). Event listeners have no error handling.

## Server emojis

Handlers run inside `runInGuild` (`guild-context.ts`), so views can call `findGuildEmoji(name)`; it reads the gateway cache. Role emojis go through `roleEmoji(role)` in `balancer/views/role-emoji.ts`: it uses `uaow_tanks`, `uaow_dps`, `uaow_heal` when the server has them, and 🔵 🔴 🟢 otherwise. The names are in `balancer.constants.ts`.

A code like `<:uaow_tanks:123…>` counts in full towards Discord limits, so results with very many players use the standard emojis. Select menus and forms cannot show custom emojis in text.

## Adding a handler

1. Add the id constant without the argument.
2. Decorate a method of an `@Injectable()` class and list the class in its module's `providers`.
3. In the view, use `` `${ID}:${argument}` ``.
4. Add it to the interaction map.

## Events in use

`guildCreate` and `guildDelete`, logged by `bot-status.listener.ts`.

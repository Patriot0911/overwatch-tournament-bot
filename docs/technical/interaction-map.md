# Interaction map

Handlers are in `src/modules/balancer/commands/`, views in `src/modules/balancer/views/`.
All prefixes start with `balancer:` and are defined in `balancer.constants.ts`.

`discordId` arguments are encoded and parsed by `src/modules/balancer/player-ref.ts`.

## Slash commands

| Command | Handler |
| --- | --- |
| `/setup-balancer [import-json]` | `setup-balance-list.command.ts` |
| `/balance-teams [algorithm]` | `balance-teams.command.ts` |
| `/setup-maps`, `/random-map` | `src/modules/maps/maps.command.ts` |
| `/ping` | `src/modules/discord/commands/ping.command.ts` |

## Public message

| Id | Type | Handler file |
| --- | --- | --- |
| `join-button`, `leave-button`, `call-manager-button`, `full-list-button` | button | `public-balancer.command.ts` |
| `join-modal` | modal | `public-balancer.command.ts` |
| `full-list-page` (page), on the private full list | button | `public-balancer.command.ts` |

View: `balance-list.view.ts`.

## Manager panel

| Id (argument) | Type | Handler file |
| --- | --- | --- |
| `add-player-button`, `add-player-modal` | button, modal | `setup-balance-list.command.ts` |
| `edit-list-button`, `edit-list-page` (page) | button | `edit-balance-list.command.ts` |
| `edit-list-select` (page; value = `discordId`) | select | `edit-balance-list.command.ts` |
| `edit-player-button`, `remove-player-button` (encoded `discordId`) | button | `edit-balance-list.command.ts` |
| `edit-player-modal` (encoded `discordId`) | modal | `edit-balance-list.command.ts` |
| `settings-button` | button | `settings.command.ts` |
| `rank-display-button` (`number` or `name`) | button | `settings.command.ts` |
| `composition-button`, `composition-modal` (`settings` or `balance`: screen to return to) | button, modal | `settings.command.ts` |
| `back-button` | button | `edit-balance-list.command.ts` |
| `balance-button`, `balance-select` | button, select | `balance-manager.command.ts` |
| `team-count-select` (value = `auto` or a number) | select | `balance-manager.command.ts` |
| `confirm-teams-button` (`algorithm[.mode]`) | button | `balance-manager.command.ts` |
| `undo-confirm-button` (`algorithm[.mode]` or `chooser`: screen to return to) | button | `balance-manager.command.ts` |
| `teams-map-button`, on the public teams post | button | `balance-manager.command.ts` |
| `reroll-button` (`algorithm[.mode]`) | button | `balance-manager.command.ts` |
| `dev-button`, `copy-json-button`, `respawn-button` | button | `dev-actions.command.ts` |
| `apply-json-button`, `apply-json-modal` | button, modal | `dev-actions.command.ts` |
| `set-owner-button`, `set-owner-select` | button, user select | `dev-actions.command.ts` |
| `end-session-button`, `end-session-confirm` | button | `dev-actions.command.ts` |

Views: `balance-list.view.ts` (list, edit), `balance-teams.view.ts` (balance), `settings.view.ts` (settings), `dev-actions.view.ts` (dev).

## Map randomizer

Handlers: `src/modules/maps/maps.command.ts`; prefixes start with `maps:`. State is found by channel id, so message ids do not matter.

| Id (argument) | Type |
| --- | --- |
| `random-button`, `another-button` (on a drawn map), `filter-button`, `reset-button`, `close-button` | button |
| `modes-select` (type whose maps are open, may be empty) | select |
| `mode-details-select` | select |
| `list-select` (map type) | select |

## Validation reports

| Id (argument) | Type | Handler file |
| --- | --- | --- |
| `issue-page` (page) | button | `issue-report.command.ts` |

## Standalone modals

| Id (argument) | Opened by |
| --- | --- |
| `setup-balance-list` | `/setup-balancer import-json:true` |
| `balance-teams` (algorithm) | `/balance-teams` |

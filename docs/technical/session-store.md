# Session store

`src/modules/balancer/balance-list-session.store.ts`: singleton, in memory, nothing goes to the database.

## State

| Map | Key → value |
| --- | --- |
| `sessions` | public message id → session |
| `linkedMessages` | message id (manager panel, full list, posted teams) → public message id |

A session holds:

| Field | Content |
| --- | --- |
| `players` | `BalancerPlayerInput[]` |
| `ownerId` | owner's Discord id |
| `settings` | `SessionSettings` (`session-settings.ts`): rank display, composition, wanted team count |
| `priorities` | Discord id → games in a row sat out; missing means 0 |
| `proposals` | panel message id → unconfirmed `BalancedTeams` shown there |
| `lastGame` | the last confirmed game: result, public messages, priorities before it; missing after an undo |

The session id **is** the public message id. Every method taking `messageId` also accepts a linked message id and resolves it. Guild and channel ids are not stored.

## Behaviour to know

- `updateSettings` replaces the settings object, so a value returned earlier does not change.
- `get` returns the live array; `addPlayer`, `updatePlayer` and `removePlayer` mutate it. Players are addressed by `discordId`, never by position: open panels outlive list changes.
- Methods return `undefined` or `false` when the session or player is missing.
- `moveSession` re-keys a session and its links (used by Respawn).
- `recordGame` (Confirm teams, after the teams are posted) updates priorities and drops every proposal of the session, so one game cannot be counted twice. `undoLastGame` restores the priorities saved with it.
- `remove` deletes the session and its links. This is the only cleanup: there is no TTL.
- The store does not check for duplicate ids; callers do.

## Syncing the public message

`PublicListService` (`public-list.service.ts`) keeps, per session, the message object, the analysis state (`pending`, `ready`, `failed`) and timers. Handlers change the store, then call:

| Method | When |
| --- | --- |
| `track(message)` | the message is posted and the session is stored |
| `changed(messageId)` | players or composition changed: cancels the running analysis and starts a new one |
| `refresh(messageId)` | anything else that is shown changed |
| `acknowledgeChange(interaction)` | Join and Leave: `changed`, plus the answer to the interaction |
| `waitForAnalysis(messageId, ms)` | a screen needs the result; returns the current state on timeout |
| `close(messageId, message)` | the session ended or moved: stops updates, then writes the final message |

- **Throttle:** an edit goes out at once if the last one was over 4 seconds ago; otherwise one edit is scheduled for the end of that interval. It renders the state at that moment, so no change is lost.
- **Analysis:** starts 250 ms after the last change, in a worker thread when the list is large.
- Failed edits are logged, not thrown.

# Session store

`src/modules/balancer/balance-list-session.store.ts`: singleton, in memory, nothing goes to the database.

## State

| Map | Key → value |
| --- | --- |
| `sessions` | public message id → `BalancerPlayerInput[]` |
| `owners` | public message id → owner's Discord id |
| `managerToSession` | manager panel message id → public message id |

The session id **is** the public message id. Every method taking `messageId` also accepts a panel id and resolves it. Guild and channel ids are not stored.

## Behaviour to know

- `get` returns the live array; `addPlayer`, `updatePlayer` and `removePlayer` mutate it. Players are addressed by `discordId`, never by position: open panels outlive list changes.
- Methods return `undefined` or `false` when the session or player is missing.
- `moveSession` re-keys a session and its panel links (used by Respawn).
- `remove` deletes the session, owner and links. This is the only cleanup: there is no TTL.
- The store does not check for duplicate ids; callers do.

## Syncing the public message

A panel is ephemeral, so handlers update it through the interaction and then call `refreshPublicList` from `balance-list.publisher.ts`. That edits the message in `interaction.channel` and does nothing if the channel is not cached. `closePublicList` removes the buttons.

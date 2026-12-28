# Mix session

## Lifecycle

1. **Open**: an administrator runs `/setup-balancer`. A public message with an empty list appears; the caller becomes the owner.
   With `import-json: true` a modal asks for a JSON list first (at least 2 players).
2. **Fill**: players use Join / Leave; managers add, edit or remove players.
3. **Balance**: a manager runs balancing any number of times. The list does not change.
4. **Close**: a manager ends the session. The public message keeps the final list without buttons; the stored list is discarded.

Sessions never expire by time, but all are lost when the bot restarts. Old messages then answer "Session expired".
A channel may hold any number of sessions at once.

## Public actions

| Button | Rule |
| --- | --- |
| Join | Opens a form with three optional ranks; at least one is required. If the user is already listed, it is prefilled and updates their entry |
| Leave | Removes the user; if not listed, says so privately |
| Call Manager | Opens the manager panel, for managers only. Notifies nobody, despite the name |

A joined player is identified by Discord ID and shown by Discord username (not server nickname).

## Public list

- Shows the player count, how many can play each role, then every player with ranks.
- A flex player counts once in every role they play.
- Order is join order.
- Players that exceed the Discord embed limit are summarised as "…and N more"; they remain in the list. With three roles each, about 34 are visible.

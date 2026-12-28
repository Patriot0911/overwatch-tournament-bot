# Mix session

## Lifecycle

1. **Open**: an administrator runs `/setup-balancer`. A public message with an empty list appears; the caller becomes the owner.
   With `import-json: true` a modal asks for a JSON list first (at least 2 players).
2. **Fill**: players use Join / Leave; managers add, edit or remove players.
3. **Balance**: a manager runs balancing any number of times and confirms the teams that will play, which posts them in the channel. The list does not change; priorities do.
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

- Shows the player count, how many can play each role, the team composition, then a table with one row per player.
- Ratings are shown as numbers by default. A manager can switch the session to short rank names: tier letter and division (`G3` = Gold 3, `GM5` = Grandmaster 5), `CH` = Champion. `·` = does not play the role.
- Below the table: how many teams are possible and how many players would sit out, what is missing for more teams when roles are the reason, and who plays first in the next game.
- After a change the possible teams are checked in the background; until then the list says it is checking.
- The message is edited at most once every 4 seconds, so several quick changes appear together.
- Names longer than 16 characters are cut in the table only.
- A flex player counts once in every role they play.
- Order is join order.
- Players that exceed the Discord embed limit are summarised as "…and N more"; they remain in the list. More than 100 fit. Then a **Show full list** button appears: it opens a private copy in pages of 50, available to anyone.

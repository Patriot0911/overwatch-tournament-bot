# Manager panel

## Access

- `/setup-balancer` and `/balance-teams` require Administrator by default (server settings can override this).
- Call Manager opens the panel for the session owner or any administrator.
- Access is checked on every action, so an open panel stops working once its user is neither owner nor administrator.
- Several managers can have panels open at once; an open panel does not refresh when someone else changes the list.

## Main actions

| Action | Rule |
| --- | --- |
| Add Player | Form: Discord ID, username, three optional ranks (at least one). Duplicate IDs are refused. The ID is not checked against Discord |
| Edit List | Pages of 25. Pick a player, then edit ranks or remove. ID and username cannot be edited. Disabled for an empty list |
| Balance | Needs at least 2 players to open; see [team-balancing.md](team-balancing.md) |
| Settings | Session settings below |
| Dev | Service actions below |

Every change also updates the public message, within 4 seconds.

Rejected data (forms and JSON) produces a private report with every problem, 8 per page.

## Settings

They belong to the session: they apply to everyone, survive Respawn and are lost when the session ends.

| Setting | Rule |
| --- | --- |
| Change composition | Players of each role per team, 0-10 each, at least one in total. Also available on the Balance screen |
| Teams | Wanted number of teams, 2-50; empty means as many as possible. In the composition form, and as a menu on the Balance screen |
| Show rank names / Show numbers | How ratings look in the public list, the panel and balance results |

## Dev actions

| Action | Rule |
| --- | --- |
| Copy JSON | Posts the list privately; as a file when too long for a message |
| Apply JSON | Replaces the whole list, an empty array included. Invalid data changes nothing |
| Respawn | Posts the balancer again at the bottom of the channel; the old message becomes a link to it. List, owner, priorities and open panels move along |
| Set owner | Gives ownership to another user, not a bot. There is one owner at a time. The panel closes for a previous owner who is not an administrator |
| End session | Asks to confirm, then closes the public message and discards the list |

## Balance flow

1. The panel shows the composition, how many teams are possible, how many players sit out, what each role needs, how much variety there is and who plays first. While the list is still being analysed it says so and offers Refresh; balancing works anyway.
2. Optionally, the manager picks the number of teams from a menu that lists line-ups and splits for each. A warning appears when only one line-up is possible.
3. The manager picks an algorithm and a mode from one menu.
4. The result appears in the same private panel: teams, role of each player, team totals, bench, score.
5. Before confirming, the balancing can be repeated any number of times: **Re-roll** picks another split (Guaranteed, Varied, Wide), **Balance again** repeats a mode that is not random, which matters after the list changed. "Change algorithm" returns to the menu. A new run cancels one still in progress in the same panel.
6. **Confirm teams** posts the teams in the channel for everyone: players with their role and rating, team totals, the bench, and a map if the channel has a [map randomizer](map-randomizer.md). It also updates priorities, see [team-balancing.md](team-balancing.md#who-sits-out). Nothing is confirmed when a player of these teams has left or dropped the assigned role, or when the bot cannot post in the channel.
7. **Undo confirm** takes the last confirmed game back: priorities return, the posted message says the teams are cancelled, and the result can be confirmed or re-rolled again. If the panel was closed, **Undo last game** on the Balance screen does the same. Older games cannot be undone.
8. **Next game** makes teams with the updated priorities.

Until confirmed, a result is visible only in the panel, and a re-roll replaces it. Each confirmation posts a new message; earlier ones stay in the channel and nobody is pinged.

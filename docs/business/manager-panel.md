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
| Show rank names / Show numbers | Switches how ratings look in the public list, the panel and balance results, for everyone. Kept until the session ends |
| Dev | Service actions below |

Every change also updates the public message.

Rejected data (forms and JSON) produces a private report with every problem, 8 per page.

## Dev actions

| Action | Rule |
| --- | --- |
| Copy JSON | Posts the list privately; as a file when too long for a message |
| Apply JSON | Replaces the whole list, an empty array included. Invalid data changes nothing |
| Respawn | Posts the balancer again at the bottom of the channel; the old message becomes a link to it. List, owner and open panels move along |
| Set owner | Gives ownership to another user, not a bot. There is one owner at a time. The panel closes for a previous owner who is not an administrator |
| End session | Asks to confirm, then closes the public message and discards the list |

## Balance flow

1. The panel shows how many teams will form and how many players sit out.
2. The manager picks an algorithm and a mode from one menu.
3. The result appears in the same private panel: teams, role of each player, team totals, bench, score.
4. In Varied and Wide modes, Re-roll picks another split. "Change algorithm" returns to the menu.

Results are not stored; a re-roll replaces the previous one.

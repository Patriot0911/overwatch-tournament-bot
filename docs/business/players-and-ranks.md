# Players and ranks

## Player

Discord ID, username, and a rating for each role they play. No rating means "does not play this role", and the balancer never places them there. At least one role is required. IDs are unique within a list.

## Entering a rank

- Rank name: `Gold 3`, `gold3`, `GOLD-3`, `Champion` (case, spaces, `-` and `_` do not matter). Division 1 is highest, 5 is lowest.
- Positive integer: used as the rating directly, on the scale below. This is **not** Blizzard's old SR scale: `3000` means Emerald 4.

Champion has no divisions.

## Rating scale

The step between divisions grows with the tier, so gaps at the top weigh more.

| Tier | Step | Division 5 | Division 1 |
| --- | --- | --- | --- |
| Bronze | 50 | 50 | 250 |
| Silver | 100 | 350 | 750 |
| Gold | 150 | 900 | 1500 |
| Platinum | 200 | 1700 | 2500 |
| Emerald | 250 | 2750 | 3750 |
| Diamond | 300 | 4050 | 5250 |
| Master | 350 | 5600 | 7000 |
| Grandmaster | 400 | 7400 | 9000 |
| Champion | - | 9450 | 9450 |

## Showing a rating

Lists show numbers or short names, see [mix-session.md](mix-session.md). The player card shows both.

A number between two ranks is shown as the higher one (3100 → Emerald 3). Anything above 9000 is Champion.

Forms are prefilled with the rank name when the rating is exactly that rank, otherwise with the number. Saving a form unchanged never changes a rating.

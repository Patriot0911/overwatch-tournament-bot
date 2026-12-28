# Map randomizer

`/setup-maps` posts a public message that draws a random map for the next game. It works alone or together with a balancer in the same channel.

## Rules

- One randomizer per channel. Running the command again moves it to a new message and keeps the chosen maps and the history.
- Only administrators and the person who set it up can use its buttons. Everyone sees the result.
- It lives in memory: a bot restart loses it, and old messages then answer that it is no longer active.

## Choosing maps

**Choose maps** opens a private screen; every change applies at once.

| Control | Effect |
| --- | --- |
| First menu | Map types to play, several at once |
| Second menu, then third | Single maps of one type |
| All standard maps | Back to the starting pool |
| Close randomizer | Ends it and removes its buttons |

The pool starts with the 31 maps of Control, Escort, Hybrid, Push and Flashpoint. Clash and Assault are not in Quick Play or Competitive, so they are off until someone ticks them. At least one map must stay.

## How a map is drawn

1. A map does not repeat until every other map of the pool has come up.
2. The type is drawn first, every type with the same chance, so Escort with 9 maps is not more frequent than Flashpoint with 3.
3. The type of the previous map is avoided when another one is available.

## Together with the balancer

If the channel has a randomizer, **Confirm teams** draws a map and shows it above the teams. **Undo confirm** returns that map to the pool. Pressing **Random map** later changes only the randomizer's message, not teams that are already posted.

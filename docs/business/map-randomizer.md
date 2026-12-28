# Map randomizer

Draws random maps. It does not need a balancer. Everything belongs to a **channel**: each channel has its own chosen maps and its own history.

| Command | Purpose | Who |
| --- | --- | --- |
| `/random-map` | Posts one random map. Works without any setup | Everyone, unless the server restricts the command |
| `/setup-maps` | Posts a message with the maps of the channel and buttons to draw and to choose maps | Administrators by default |

## Drawing

- Every drawn map is a separate public message with the map and its type.
- **Another map** under it replaces the map in the same message. The person who drew it, the person who ran `/setup-maps` and administrators can press it.
- `/random-map`, the setup message and the button under balanced teams share the maps and history of the channel.

A map is chosen like this:

1. A map does not repeat until every other map of the channel has come up. A replaced map counts too.
2. The type is drawn first, every type with the same chance, so Escort with 9 maps is not more frequent than Flashpoint with 3.
3. The type of the previous map is avoided when another one is available.

## Choosing maps

A channel starts with the 31 maps of Control, Escort, Hybrid, Push and Flashpoint. Clash and Assault are not in Quick Play or Competitive, so they are off until someone ticks them.

The setup message lists the maps of the channel and the last five drawn. Only administrators and the person who set it up can use its buttons. **Choose maps** opens a private screen; every change applies at once.

| Control | Effect |
| --- | --- |
| First menu | Map types to play, several at once |
| Second menu, then third | Single maps of one type; at least one map must stay in total |
| All standard maps | Back to the starting maps |
| Close randomizer | Removes the buttons, and forgets the chosen maps and history |

Running `/setup-maps` again moves the message down and keeps the chosen maps. A bot restart loses them: the channel is back to the starting maps.

## Under balanced teams

The teams posted by **Confirm teams** have a **Random map** button. The map appears above the teams, and the button becomes **Another map**. Only managers of that balancer can press it, while its session is open. A map drawn elsewhere never changes posted teams.

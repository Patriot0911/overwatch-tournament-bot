# Documentation index

Read only the file that matches your question. Each file is self-contained.
Docs describe the code as it is now; planned work does not belong here.

## Business logic: what the bot does and why

| Question | File |
| --- | --- |
| What is this product, what is a mix, what does a term mean? | [business/overview.md](business/overview.md) |
| How does a list open, fill up, move and close? | [business/mix-session.md](business/mix-session.md) |
| What can a manager do, and who counts as one? | [business/manager-panel.md](business/manager-panel.md) |
| What is a player, how are ranks turned into numbers? | [business/players-and-ranks.md](business/players-and-ranks.md) |
| How are teams formed, what is "balanced", who sits out? | [business/team-balancing.md](business/team-balancing.md) |
| How are maps chosen and drawn? | [business/map-randomizer.md](business/map-randomizer.md) |

## Technical: how it is built

| Question | File |
| --- | --- |
| Stack, modules, startup, where does code go? | [technical/architecture.md](technical/architecture.md) |
| How are commands, buttons, modals and events routed? | [technical/discord-layer.md](technical/discord-layer.md) |
| Which custom id belongs to which handler and view? | [technical/interaction-map.md](technical/interaction-map.md) |
| Where does list state live, how are messages linked? | [technical/session-store.md](technical/session-store.md) |
| Which language is a text shown in, how to add one? | [technical/localization.md](technical/localization.md) |
| Balancer service API, problem model, scoring, algorithms | [technical/balancer-engine.md](technical/balancer-engine.md) |
| Players/options JSON format and validation | [technical/input-schemas.md](technical/input-schemas.md) |
| Env variables, entities, migrations | [technical/config-and-database.md](technical/config-and-database.md) |
| Running and adding tests, benchmark | [technical/testing.md](technical/testing.md) |
| Docker, compose, CI/CD | [technical/deployment.md](technical/deployment.md) |

## Audit

| Question | File |
| --- | --- |
| Known technical problems, by priority | [audit/technical-issues.md](audit/technical-issues.md) |

## Maintenance

- Change the matching file in the same commit as the behaviour.
- Business files hold rules and no code details; technical files link to them instead of repeating them.
- When an audit issue is fixed, delete its entry.

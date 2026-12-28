# Деплой на сервер

Один сервер, Docker Compose, один інстанс бота. Бот сам підключається до Discord, тому немає ні reverse proxy, ні опублікованих портів.

```
Discord ◄── ow-bot ──► ow-postgres      (compose-проєкт ow-balancer, /app/ow-balancer)
```

Postgres доступний лише всередині проєкту `ow-balancer`; з хоста — через `docker compose exec postgres`.

## Файли

| Файл | Що це | На сервері |
|---|---|---|
| `docker-compose.yml` | `postgres` + одноразовий `migrate` + `bot`; `bot` стартує лише після успішного `migrate` | `/app/ow-balancer/docker-compose.yml` |
| `.env.example` | шаблон єдиного `.env` (Discord, БД, тег образу) | `/app/ow-balancer/.env`, `chmod 600` |
| `docker/daemon.json` | ротація логів Docker, `live-restore`; налаштування всього хоста, тож якщо файл уже є, не перезаписувати | `/etc/docker/daemon.json` |

`docker-compose.yml` у корені репо — локальний повний стек зі збіркою з коду, на сервері він не потрібен.

## Як іде деплой

Push (merge PR) у `production` → `.github/workflows/deploy.yml`:

1. `ci` — той самий `ci.yml` (lint, typecheck, build, тести, міграції на порожній БД); без нього далі не йде.
2. `build · push` — образ у GHCR з тегами `latest` і `sha-<short>`.
3. `deploy to server` — SSH на сервер: `docker compose pull` → `up -d` (спершу `migrate`, потім перестворюється `bot`) → через 20 с перевіряє, що бот працює й не перезапускається (інакше друкує логи й падає) → `docker image prune -f`.

Якщо `migrate` падає, `up -d` завершується помилкою, а новий `bot` не стартує.

**Списки гравців живуть у пам'яті**, тому кожен деплой або рестарт бота скидає активні списки й пріоритети. Деплоїти краще між іграми.

## Одноразове налаштування

На сервері:

```bash
mkdir -p /app/ow-balancer && cd /app/ow-balancer
# скопіювати сюди docker-compose.yml і .env.example з цієї папки
cp .env.example .env && chmod 600 .env     # заповнити
docker login ghcr.io -u <github-user>      # PAT з read:packages, якщо пакет приватний
docker compose config -q                   # перевірка: змінні й синтаксис
```

У GitHub, environment `production`: secrets `SSH_HOST`, `SSH_USER`, `SSH_KEY`. Потім push у `production` — перший деплой збере образ і підніме стек.

`docker-compose.yml` на сервер workflow не копіює: змінив його в репо — онови вручну. Нову обов'язкову змінну додай у `.env` раніше за новий compose. `docker compose down -v` — ніколи: видалить том з БД.

## Ручні операції

```bash
cd /app/ow-balancer
docker compose ps
docker compose logs -f bot
docker compose run --rm bot migrate:show

# бекап БД
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > backup.sql

# відкат на попередній образ (лише код, схема лишається новою)
BOT_TAG=sha-abc1234 docker compose up -d --no-deps bot
```

Щоб відкат пережив наступний `docker compose up -d`, запиши `BOT_TAG` у `.env`.

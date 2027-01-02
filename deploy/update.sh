#!/usr/bin/env bash
set -euo pipefail

image=ghcr.io/hpaez/quiltro-bot
app=/opt/apps/quiltro-bot

cd "$app"
exec 9>.update.lock
flock -n 9 || exit 0

docker pull --quiet "$image:latest" >/dev/null
latest="$(docker image inspect --format '{{.Id}}' "$image:latest")"
if [[ -f .attempted && "$(<.attempted)" == "$latest" ]]; then
  exit 0
fi

revision="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$latest")"
if [[ ! "$revision" =~ ^[0-9a-f]{40}$ ]]; then
  echo "The image has no commit SHA; publish it again with the Deploy to VPS workflow."
  exit 1
fi
docker tag "$latest" "$image:$revision"
export QUILTRO_BOT_TAG="$revision"

container="$(docker create "$latest")"
trap 'docker rm "$container" >/dev/null' EXIT
mkdir -p lavalink
docker cp "$container:/app/release/docker-compose.yml" docker-compose.yml
docker cp "$container:/app/release/lavalink/application.yml" lavalink/application.yml

echo "$latest" > .attempted
echo "Deploying $revision"
docker compose pull --quiet
docker volume create quiltro-bot_quiltro-data >/dev/null
docker compose run -T --rm --no-deps --user root --cap-add CHOWN --cap-add DAC_OVERRIDE --cap-add FOWNER --entrypoint chown lavalink -R lavalink:lavalink /opt/Lavalink/plugins </dev/null
docker compose run -T --rm --no-deps --user root --cap-add CHOWN --cap-add DAC_OVERRIDE --cap-add FOWNER --entrypoint chown bot -R node:node /app/data </dev/null
if ! docker compose up -d --remove-orphans --wait --wait-timeout 120; then
  docker compose ps
  docker compose logs --tail 50
  exit 1
fi
docker image prune -f
docker images "$image" --format '{{.CreatedAt}}\t{{.Repository}}:{{.Tag}}' |
  sort -r | cut -f2 | { grep -v ':latest$' || true; } | tail -n +3 | xargs -r docker rmi || true
docker compose ps

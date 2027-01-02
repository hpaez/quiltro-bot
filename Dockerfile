# First Stage: Build image
FROM node:26.15.1-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS builder

# Set the npm_config_user environment variable to root
ENV npm_config_user=root

# Set working directory
WORKDIR /app

# Copy npm configuration files
COPY package*.json ./

# Install dependencies (exactly what package-lock.json says)
RUN npm ci

# Copy and build the source code
COPY . .
RUN npm run build && \
  npm prune --omit=dev && \
  npm cache clean --force



# Second Stage: Final image
FROM node:26.15.1-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e

# Set working directory
WORKDIR /app

# Copy only the necessary files from the builder stage
COPY --from=builder /app/dist ./dist
# Territory emblems that become emojis of the bot
COPY --from=builder /app/assets ./assets
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./
COPY docker-compose.prod.yml ./release/docker-compose.yml
COPY lavalink/application.yml ./release/lavalink/application.yml

RUN mkdir -p /app/data && \
  chown node:node /app/data

USER node

# The bot has no HTTP server: it writes a heartbeat file (service/helper/health.ts)
# every 30 s while it is connected to Discord. The container is unhealthy when the
# file is missing or older than 90 s (three missed beats).
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "const {statSync}=require('node:fs');const {join}=require('node:path');const {tmpdir}=require('node:os');process.exit(Date.now()-statSync(join(tmpdir(),'quiltro-bot-healthy')).mtimeMs<90000?0:1)"

# Run the service. `node` directly (not `npm start`): it receives the stop signal itself,
# so the bot can leave Discord and close the database before the container ends.
CMD ["node", "."]

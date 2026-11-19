# First Stage: Build image
FROM node:26.13.1-slim@sha256:e6bedef217677b276c591795e169840edd9096dbf13f29df8ef8d1856b8820bc AS builder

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
FROM node:26.13.1-slim@sha256:e6bedef217677b276c591795e169840edd9096dbf13f29df8ef8d1856b8820bc

# Set working directory
WORKDIR /app

# Copy only the necessary files from the builder stage
COPY --from=builder /app/dist ./dist
# Territory emblems that become emojis of the bot
COPY --from=builder /app/assets ./assets
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./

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

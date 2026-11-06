# First Stage: Build image
FROM node:26.13.0-slim AS builder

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
RUN npm run build



# Second Stage: Final image
FROM node:26.13.0-slim

# Set working directory
WORKDIR /app

# Copy only the necessary files from the builder stage
COPY --from=builder /app/dist ./dist
# Territory emblems that become emojis of the bot
COPY --from=builder /app/assets ./assets
COPY package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev && \
  npm cache clean --force && \
  rm -rf /root/.npm /tmp/*

# Run the service
CMD ["npm", "start"]

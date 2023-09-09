# First Stage: Build image
FROM node:latest as builder

# Set the npm_config_user environment variable to root
ENV npm_config_user=root

# Set working directory
WORKDIR /app

# Copy npm configuration files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy and build the source code
COPY . .
RUN npm run build



# Second Stage: Final image
FROM node:latest

# Set working directory
WORKDIR /app

# Copy only the necessary files from the builder stage
COPY --from=builder /app/dist ./dist
COPY package*.json ./

# Install only production dependencies
RUN npm install --only=production && \
  npm cache clean --force && \
  rm -rf /root/.npm /tmp/*

# Run the service
CMD ["npm", "start"]

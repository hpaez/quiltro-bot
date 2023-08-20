# Build image node
FROM node:latest

USER hpaez

# Install system dependencies
RUN apt-get update && \
    apt-get install -y

# Set working directory
WORKDIR /app

# Copy project files
COPY . .

# Clear cache
RUN apt-get clean && rm -rf /var/lib/apt/lists/*

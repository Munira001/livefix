FROM node:22-bookworm-slim

# Install headless Chromium and required fonts/shared libs for Playwright
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ca-certificates \
    fonts-liberation \
    fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

ENV CHROME_PATH=/usr/bin/chromium \
    PORT=10000

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build

ENV NODE_ENV=production \
    NODE_OPTIONS="--max-old-space-size=128"

EXPOSE 10000

CMD ["npm", "run", "start"]

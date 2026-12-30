# Suuq Voice - production container (the same zero-dependency Node handler).
# Build:  docker build -t suuq-voice .
# Run:    docker run -d --name suuq-voice -p 3000:3000 \
#           --env-file .env -v suuq-data:/app/.data suuq-voice
# The durable state snapshot lives in the volume (statelessness: state outlives the
# container, exactly like KV outlives the edge isolate).

FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY backend/src ./backend/src
# API-only image (storefront + mounts served by Workers Static Assets or a CDN).
# To serve the web UIs from this container too, build first on the host
# (`npm install && npm run build:web` in frontend/customer-app + the four apps)
# and uncomment - the Node adapter resolves mounts against /app:
# COPY frontend/customer-app/dist ./frontend/customer-app/dist
# COPY frontend/seller-dashboard/dist ./frontend/seller-dashboard/dist
# COPY frontend/admin-panel/dist ./frontend/admin-panel/dist
# COPY frontend/driver-app/dist ./frontend/driver-app/dist
# COPY frontend/edge-kiosk/dist ./frontend/edge-kiosk/dist

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/.data

VOLUME ["/app/.data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "backend/src/adapters/node.js"]

FROM node:24-bookworm-slim AS frontend
WORKDIR /app/mtdriving-sistema
COPY mtdriving-sistema/package*.json ./
RUN npm ci
COPY mtdriving-sistema/ ./
ENV VITE_PERSISTENCIA=postgres
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server/*.mjs ./
COPY db/ /app/db/
COPY mtdriving-sistema/src/ /app/mtdriving-sistema/src/
COPY --from=frontend /app/mtdriving-sistema/dist/ /app/mtdriving-sistema/dist/
USER node
EXPOSE 3000
CMD ["node", "index.mjs"]

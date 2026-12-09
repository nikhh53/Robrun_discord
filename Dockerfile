FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npx tsc -p tsconfig.json --sourceMap false

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY assets ./assets
# Die SQLite-Datei liegt im Volume /data, das dem Benutzer node gehören muss.
RUN mkdir /data && chown node:node /data
USER node
CMD ["node", "dist/index.js"]

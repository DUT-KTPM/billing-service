FROM node:24.21.0-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY nest-cli.json tsconfig*.json ./
COPY src ./src
RUN npm run build

FROM node:24.21.0-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=3005
ENV DATABASE_ENABLED=false
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3005
CMD ["node", "dist/main.js"]

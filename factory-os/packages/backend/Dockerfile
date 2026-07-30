FROM node:20-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/backend ./packages/backend
COPY packages/shared ./packages/shared
RUN corepack enable && pnpm install --frozen-lockfile
RUN pnpm --filter @factory-os/backend build

FROM node:20-alpine AS production
WORKDIR /app
COPY --from=build /app/packages/backend/dist ./dist
COPY --from=build /app/packages/backend/package.json ./
RUN corepack enable && pnpm install --prod --frozen-lockfile
EXPOSE 4000
CMD ["node", "dist/index.js"]

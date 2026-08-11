FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci
COPY prisma prisma
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder npm run db:generate && npm run build -w @shelfiq/shared && npm run build -w @shelfiq/api

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/prisma ./prisma
RUN mkdir -p /app/storage/uploads
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]

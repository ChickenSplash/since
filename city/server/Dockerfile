# Built from the city folder: docker build -f server/Dockerfile .
FROM node:26-alpine AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY src src
COPY server server
RUN npm run build:server

FROM node:26-alpine
WORKDIR /app
COPY --from=build /src/dist/server.cjs server.cjs
USER node
ENV PORT=3400 NODE_ENV=production
EXPOSE 3400
CMD ["node", "server.cjs"]

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build
FROM nginx:alpine AS client
COPY --from=build /app/dist /usr/share/nginx/html
FROM node:24-bookworm-slim AS server
ENV NODE_ENV=production PORT=3001
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY shared ./shared
USER node
EXPOSE 3001
CMD ["node","server/index.js"]

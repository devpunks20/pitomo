# syntax=docker/dockerfile:1.4
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
COPY --from=front_env .env.front /tmp/.env.front
RUN set -a \
    && . /tmp/.env.front \
    && set +a \
    && npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

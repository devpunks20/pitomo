# syntax=docker/dockerfile:1.4
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# VITE_* from admin_env additional context (mirror web/front_env)
COPY --from=admin_env .env.admin /tmp/.env.admin
RUN set -a \
    && . /tmp/.env.admin \
    && set +a \
    && npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

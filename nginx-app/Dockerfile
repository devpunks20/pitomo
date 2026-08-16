# syntax=docker/dockerfile:1.4
FROM nginx:mainline-alpine

COPY nginx-app/nginx.conf /etc/nginx/nginx.conf
COPY nginx-app/default.conf /etc/nginx/conf.d/default.conf

ARG VIRTUAL_HOST
ARG VIRTUAL_PORT=80
ARG LETSENCRYPT_HOST
ARG LETSENCRYPT_EMAIL

RUN set -eu; \
    test -n "${VIRTUAL_HOST}" || (echo "VIRTUAL_HOST build-arg is required" >&2; exit 1); \
    test -n "${LETSENCRYPT_HOST}" || (echo "LETSENCRYPT_HOST build-arg is required" >&2; exit 1)

ENV VIRTUAL_HOST=${VIRTUAL_HOST} \
    VIRTUAL_PORT=${VIRTUAL_PORT} \
    LETSENCRYPT_HOST=${LETSENCRYPT_HOST} \
    LETSENCRYPT_EMAIL=${LETSENCRYPT_EMAIL}

EXPOSE 80 8080
CMD ["nginx", "-g", "daemon off;"]

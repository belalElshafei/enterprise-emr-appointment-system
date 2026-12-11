FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . ./
RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

ENV PORT=80
ENV BACKEND_URL=http://server:5000
EXPOSE 80

CMD ["/bin/sh", "-c", "DNS=$(awk '$1==\"nameserver\"{print $2; exit}' /etc/resolv.conf); case \"$DNS\" in *:*) DNS=\"[$DNS]\" ;; esac; sed -i \"s|listen 80;|listen ${PORT:-80};|g; s|127.0.0.11|${DNS:-8.8.8.8}|g; s|http://server:5000|${BACKEND_URL:-http://server:5000}|g\" /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"]

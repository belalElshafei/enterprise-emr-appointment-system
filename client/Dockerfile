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

CMD ["/bin/sh", "-c", "RESOLVER='127.0.0.11'; if [ \"${BACKEND_URL}\" != 'http://server:5000' ]; then RESOLVER='8.8.8.8 1.1.1.1'; fi; echo \"Starting nginx on port ${PORT:-80} with backend ${BACKEND_URL:-http://server:5000} and resolver ${RESOLVER}\"; sed -i \"s|listen 80;|listen ${PORT:-80};|g; s|127.0.0.11|${RESOLVER}|g; s|http://server:5000|${BACKEND_URL:-http://server:5000}|g\" /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"]

# The production build served by nginx, to measure it locally (Lighthouse, pnpm perf --url).
#   docker build -f docker/Dockerfile -t playtak-ui .
#   docker run --rm -p 8080:80 playtak-ui
FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@11
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
# compressed copies beside the files, which nginx's gzip_static serves, as the live server's gz-html.sh does
RUN find dist -type f -regex '.*\.\(html\|js\|css\|json\|svg\|webmanifest\|txt\)$' -exec gzip -9 -k {} +

FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

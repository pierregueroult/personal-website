# Build the static site, then serve it with static-web-server, a small Rust file server.
# Pinned by digest: the tags are mutable, the digests are not.

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build
# Brotli and gzip copies next to every text file, compressed once here instead of on each request
RUN apk add --no-cache brotli \
 && find dist -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' -o -name '*.xml' -o -name '*.txt' -o -name '*.md' \) \
    -exec brotli --best --keep {} + \
    -exec gzip -9 -k {} +

# The test deployment must stay out of search engines: build with --build-arg INDEXABLE=true for the real site.
ARG INDEXABLE=false
COPY sws.toml /app/sws.toml
RUN if [ "$INDEXABLE" != "true" ]; then printf '\n[[advanced.headers]]\nsource = "/**"\n[advanced.headers.headers]\nX-Robots-Tag = "noindex, nofollow"\n' >> /app/sws.toml; fi

FROM joseluisq/static-web-server:2.44.3@sha256:ccf2d666ffe5f8ef2ec96bc40f07757605998c04b78f7d8fdb98a584dd4f5717
COPY --from=build /app/dist /public
COPY --from=build /app/sws.toml /etc/sws.toml
ENV SERVER_CONFIG_FILE=/etc/sws.toml
EXPOSE 80

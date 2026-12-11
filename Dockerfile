# Build the static site, then serve it with sheet-server (server/), a Rust file server with no dependencies.
# Pinned by digest: the tags are mutable, the digests are not.

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build
WORKDIR /app
COPY client/package.json client/bun.lock ./
RUN bun install --frozen-lockfile
COPY client/ ./
RUN bun test && bun run build
# Brotli and gzip copies next to every text file, compressed once here instead of on each request
RUN apk add --no-cache brotli \
 && find dist -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' -o -name '*.xml' -o -name '*.txt' -o -name '*.md' -o -name '*.json' -o -name '*.webmanifest' \) \
    -exec brotli --best --keep {} + \
    -exec gzip -9 -k {} +

FROM rust:1.100.1-alpine@sha256:18f976945a72e7862f00f6aa3b3c96e4abb0db4316dbb098498b0eb1b936c915 AS server
WORKDIR /server
COPY server/ ./
# musl links statically by default: the binary runs in an empty image
RUN cargo test --release --locked && cargo build --release --locked

FROM scratch
COPY --from=server /server/target/release/sheet-server /sheet-server
COPY --from=build /app/dist /public
# The test deployment stays out of search engines: build with --build-arg INDEXABLE=true
# for the real site, or set INDEXABLE=true when the container starts.
ARG INDEXABLE=false
ENV INDEXABLE=$INDEXABLE PORT=80 ROOT=/public
EXPOSE 80
ENTRYPOINT ["/sheet-server"]

# Build the static site, then serve it with sheet-server (server/), a Rust file server with no dependencies.
# Pinned by digest: the tags are mutable, the digests are not.

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build
# Laid out like the repository: the tests also read the Agent Plugin files at its root
WORKDIR /repo/client
COPY client/package.json client/bun.lock ./
RUN bun install --frozen-lockfile
COPY plugin.json mcp.json server.json /repo/
COPY skills/ /repo/skills/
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
COPY --from=build /repo/client/dist /public
ENV PORT=80 ROOT=/public
EXPOSE 80
ENTRYPOINT ["/sheet-server"]

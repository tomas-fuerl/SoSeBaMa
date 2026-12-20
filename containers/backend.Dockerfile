FROM node:24.21.0-bookworm-slim@sha256:0e0ff40c39bc087845bfb27465a0df4ea419520094bc35842ff83dd8cbe6f9b6 AS dependencies

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@11.18.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/eslint-config/package.json packages/eslint-config/package.json
COPY packages/observability/package.json packages/observability/package.json
COPY packages/runtime-health/package.json packages/runtime-health/package.json
COPY packages/testing/package.json packages/testing/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json
COPY packages/validation/package.json packages/validation/package.json

RUN pnpm install --frozen-lockfile --ignore-scripts --strict-peer-dependencies

FROM dependencies AS build

COPY apps/api apps/api
COPY apps/worker apps/worker
COPY packages/config packages/config
COPY packages/contracts packages/contracts
COPY packages/observability packages/observability
COPY packages/runtime-health packages/runtime-health
COPY packages/typescript-config packages/typescript-config
COPY packages/validation packages/validation

# Every deployed workspace package is built here. `pnpm deploy` copies each
# dependency with its `exports` entry pointing at `dist`, so a package without a
# build produces a deployed artifact whose entry point does not exist, whether
# or not anything imports it at runtime.
RUN pnpm --filter @sobama/config run build \
    && pnpm --filter @sobama/contracts run build \
    && pnpm --filter @sobama/observability run build \
    && pnpm --filter @sobama/runtime-health run build \
    && pnpm --filter @sobama/api run build \
    && pnpm --filter @sobama/worker run build
RUN pnpm --filter @sobama/api deploy --prod --legacy /output/api
RUN pnpm --filter @sobama/worker deploy --prod --legacy /output/worker

FROM node:24.21.0-bookworm-slim@sha256:0e0ff40c39bc087845bfb27465a0df4ea419520094bc35842ff83dd8cbe6f9b6 AS runtime

ENV NODE_ENV=production

# Nur die betroffenen Bookworm-Pakete aktualisieren. Die Versionsbindung
# von bsdutils enthält zusätzlich die Debian-Epoche 1.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install --yes --no-install-recommends --only-upgrade \
      apt=2.6.2 \
      bsdutils=1:2.38.1-5+deb12u4 \
      libapt-pkg6.0=2.6.2 \
      libblkid1=2.38.1-5+deb12u4 \
      libc-bin=2.36-9+deb12u15 \
      libc6=2.36-9+deb12u15 \
      libmount1=2.38.1-5+deb12u4 \
      libpam-modules=1.5.2-6+deb12u3 \
      libpam-modules-bin=1.5.2-6+deb12u3 \
      libpam-runtime=1.5.2-6+deb12u3 \
      libpam0g=1.5.2-6+deb12u3 \
      libpcre2-8-0=10.42-1+deb12u2 \
      libsmartcols1=2.38.1-5+deb12u4 \
      libuuid1=2.38.1-5+deb12u4 \
      libzstd1=1.5.4+dfsg2-5+deb12u1 \
      login=1:4.13.1+dfsg1-0+deb12u1 \
      mount=2.38.1-5+deb12u4 \
      passwd=1:4.13.1+dfsg1-0+deb12u1 \
      perl-base=5.36.0-7+deb12u4 \
      tzdata=2026f-0+deb12u1 \
      util-linux=2.38.1-5+deb12u4 \
      util-linux-extra=2.38.1-5+deb12u4 \
      zlib1g=1:1.2.13.dfsg-1+deb12u1 \
    && rm -rf /var/lib/apt/lists/*

# Die Runtime startet ausschliesslich `node`; die Healthchecks nutzen ebenfalls
# nur `node -e`. npm und corepack werden nicht benoetigt, bringen aber ein
# eigenes gebuendeltes Abhaengigkeitsset mit. Das Entfernen reduziert sowohl die
# Angriffsflaeche als auch die Scanflaeche des Images.
RUN rm -rf \
    /usr/local/lib/node_modules/npm \
    /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm \
    /usr/local/bin/npx \
    /usr/local/bin/corepack

WORKDIR /opt/sobama

COPY --from=build --chown=node:node /output/api ./api
COPY --from=build --chown=node:node /output/worker ./worker

USER node

CMD ["node", "/opt/sobama/api/dist/container-main.js"]

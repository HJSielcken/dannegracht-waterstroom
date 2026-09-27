# syntax=docker/dockerfile:1

# --- Source ---
# SOURCE=worktree (default, dev): the files in the build context, uncommitted changes included.
# SOURCE=commit (production): one commit, taken with `git archive` from the repo's .git, which
# the compose file passes as the named context `repo-git`. REF picks the branch, tag or sha.
ARG SOURCE=worktree

FROM scratch AS worktree
COPY . /

FROM alpine/git:latest AS git-archive
ARG REF=main
RUN --mount=type=bind,from=repo-git,target=/repo.git \
  mkdir /src && git --git-dir=/repo.git -c safe.directory='*' archive "$REF" | tar -x -C /src

FROM scratch AS commit
COPY --from=git-archive /src /

FROM ${SOURCE} AS source

# --- Base: Node with pnpm (keep in sync with packageManager in package.json) ---
FROM node:26-alpine AS base
RUN npm install -g pnpm@12.6.0 && npm cache clean --force
WORKDIR /app
COPY --from=source /package.json /pnpm-lock.yaml /pnpm-workspace.yaml ./

# --- Build: static Vite bundle ---
FROM base AS build
RUN pnpm install --frozen-lockfile

COPY --from=source / .

# The front end talks to the /ais and /levels endpoints of server/ on the same origin.
ARG VITE_AIS_PROXY_URL=/ais
ENV VITE_AIS_PROXY_URL=${VITE_AIS_PROXY_URL}
RUN pnpm run build

# --- Production dependencies only ---
FROM base AS deps
RUN pnpm install --prod --frozen-lockfile

# --- Runtime: one Node process serves the app, /levels and /ais ---
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080

COPY --from=source /package.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY --from=source /server ./server
COPY --from=build /app/dist ./dist

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
CMD ["node", "server/index.ts"]

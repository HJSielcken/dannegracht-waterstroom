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

# --- Build: SvelteKit app (adapter-node) ---
# adapter-node bundles the devDependencies into build/; `dependencies` (ws) stay in node_modules.
# pnpm: keep the version in sync with packageManager in package.json.
FROM node:26-alpine AS build
RUN npm install -g pnpm@12.6.0 && npm cache clean --force
WORKDIR /app
COPY --from=source /package.json /pnpm-lock.yaml /pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY --from=source / .
RUN pnpm run build && pnpm prune --prod

# --- Run: one Node process serves the page and the remote functions (levels, live AIS) ---
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
# Files keep the build folder's permissions, which on the NAS can be owner-only (700);
# make the app readable for the `node` user whatever they were.
RUN chmod -R a+rX /app

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
CMD ["node", "build"]

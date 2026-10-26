# Dockerfile — the whole repository, built once, run as three images. Step 32.
#
# Today: one BUILD stage installs the workspace from the lockfile and runs
# `pnpm -r build` exactly as a developer does; three small stages start from it:
#   slot      — Dragon Run's slot service (§5.2), `node dist/index.js` on :4100.
#               Its own startup gate runs `pnpm math:validate`'s script first and
#               refuses to serve bad maths; §9.3's ceiling fires at module load.
#   platform  — the platform service (§5.1), `node dist/index.js` on :4000.
#               It applies the numbered migrations at boot and refuses to start on
#               a schema it cannot apply, or on §9.7's XP ceiling (levels.json).
#   client    — the built client (`client/dist`) served by nginx, with §13's two
#               hosting rules (`client/nginx.conf`).
# Later: phase 2 deploys the slot service as a Lambda (`pnpm deploy` already
# builds that package); this file is the LOCAL way to run the stack, not the
# deploy. Nothing here replaces `pnpm slot`, `pnpm platform` or `pnpm dev`.
#
# WHY ONE FILE WITH STAGES, NOT A DOCKERFILE PER SERVICE: the three are one
# workspace — the platform and the slot service share @rfs/contracts and
# @rfs/server-log, the client imports the contracts too — and `pnpm -r build` is
# the one command that builds all of it in the right order. Three Dockerfiles
# would be three copies of the install-and-build, free to drift (the duplication
# this project removes wherever it finds it).
#
# WHY THE WHOLE REPOSITORY IS COPIED: the slot service's gate spawns
# `tools/math-validate/index.ts` and reads `games/dragon-run/math/` by path; the
# platform reads its migrations from `src/storage/migrations/` and its table from
# `config/levels.json`. Copying only `dist/` would break all four on purpose-built
# images nobody has measured. Image size is not a goal in phase 1.
#
# PINNED: Node 22.17.1 (the version every step has run on, `docs/steps/24…`),
# pnpm 11.25.0 (`packageManager` in package.json), nginx 1.27. NEW DEPENDENCIES,
# said: these base images replace nothing — before step 32 the stack ran only on
# the host. Postgres's image is in compose.yaml.

FROM node:22.17.1-bookworm-slim AS build
RUN npm install -g pnpm@11.25.0
WORKDIR /repo
COPY . .
# THE LOCKFILE DECIDES. `--frozen-lockfile` refuses to start rather than resolve
# a different tree from the one the repository was tested with.
RUN pnpm install --frozen-lockfile
# The client bakes the platform's address in at build time (a `VITE_` variable).
# The browser runs on the HOST, so it reaches the platform at the port Compose
# publishes there — localhost:4000 — not at the service name `platform`.
ARG VITE_PLATFORM_URL=http://localhost:4000
ENV VITE_PLATFORM_URL=${VITE_PLATFORM_URL}
RUN pnpm -r build

FROM build AS slot
WORKDIR /repo/games/dragon-run/service
EXPOSE 4100
CMD ["node", "dist/index.js"]

FROM build AS platform
WORKDIR /repo/services/platform
EXPOSE 4000
CMD ["node", "dist/index.js"]

FROM nginx:1.27-alpine AS client
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/client/dist /usr/share/nginx/html
EXPOSE 80

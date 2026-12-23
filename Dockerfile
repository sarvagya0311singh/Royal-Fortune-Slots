# Dockerfile — the whole repository, built once, run as three images. Step 32;
# reshaped at step 34 so the LOCAL stack has production's shape.
#
# Today: one BUILD stage installs the workspace from the lockfile and runs
# `pnpm -r build` exactly as a developer does; three small stages start from it:
#   slot      — Synth Run's slot service AS ITS LAMBDA PACKAGE (step 34). The
#               build runs `pnpm deploy` — validator on the repo's maths, the
#               package, the validator again on the packaged copy, an invoke
#               from a copy outside the repo — so BAD MATHS FAILS THE IMAGE
#               BUILD, as it will fail a real deploy (a Lambda has no start, so
#               there is no startup gate to refuse later). The container then
#               serves `.lambda/synth-run` through tools/lambda-local on :4100,
#               the stand-in for AWS's runtime. LOCAL ONLY: production runs this
#               package on AWS Lambda, and this stage is never built on Railway.
#               (Step 32's slot ran `node dist/index.js`, whose startup gate
#               refused bad maths at boot. Production will not have that process.)
#   platform  — the platform service (§5.1), `node dist/index.js` on :4000.
#               It applies the numbered migrations at boot and refuses to start on
#               a schema it cannot apply, or on §9.7's XP ceiling (levels.json).
#   client    — the built client (`client/dist`) served by nginx, with §13's two
#               hosting rules (`client/nginx.conf`).
# Later: Railway builds the `platform` and `client` stages of THIS file (the
# deployment rulings of 2026-11-22); the slot service is deployed as a Lambda
# (step 36), never from here. (Step 32 wrote: "phase 2 deploys the slot service
# as a Lambda … this file is the LOCAL way to run the stack, not the deploy" —
# the owner has since moved that Lambda into phase 1.) Nothing here replaces
# `pnpm slot`, `pnpm platform` or `pnpm dev`.
#
# WHY ONE FILE WITH STAGES, NOT A DOCKERFILE PER SERVICE: the three are one
# workspace — the platform and the slot service share @rfs/contracts and
# @rfs/server-log, the client imports the contracts too — and `pnpm -r build` is
# the one command that builds all of it in the right order. Three Dockerfiles
# would be three copies of the install-and-build, free to drift (the duplication
# this project removes wherever it finds it).
#
# WHY THE WHOLE REPOSITORY IS COPIED: the slot service's gate spawns
# `tools/math-validate/index.ts` and reads `games/synth-run/math/` by path; the
# platform reads its migrations from `src/storage/migrations/` and its table from
# `config/levels.json`. Copying only `dist/` would break all four on purpose-built
# images nobody has measured. Image size is not a goal in phase 1.
#
# PINNED: Node 22.17.1 (the version every step has run on, `docs/steps/24…`),
# pnpm 11.25.0 (`packageManager` in package.json), nginx 1.27. NEW DEPENDENCIES,
# said: these base images replace nothing — before step 32 the stack ran only on
# the host. Postgres's image is in compose.yaml.
#
# WHICH IMAGE A PLAIN `docker build .` MAKES — step 34. Railway builds a
# Dockerfile without choosing a `--target`, so the LAST stage is what it gets.
# The last stage is `FROM ${RFS_SERVICE}`: the stage NAMED by this argument.
#   docker build .                                → client   (the default)
#   docker build --build-arg RFS_SERVICE=platform .  → platform
# Railway sets RFS_SERVICE per service. compose.yaml keeps its explicit
# `target:` lines and never reaches the last stage. A name that is not a stage
# is read as an IMAGE name: `nope` fails the build (no such image) — but a real
# image name such as `nginx` would quietly build THAT, so set only a stage name.
ARG RFS_SERVICE=client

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
WORKDIR /repo
# THE GATE, AT BUILD TIME. A refusal here exits 1 and the image is not built.
# STEP 103: which game to package. `--build-arg RFS_GAME=viking-raid` for Viking Raid;
# without it, Synth Run, so compose.yaml and the release commands on file are unchanged.
ARG RFS_GAME=synth-run
ENV RFS_GAME=${RFS_GAME}
RUN pnpm deploy games/${RFS_GAME}
EXPOSE 4100
# lambda-local's `listen(PORT)` names no host, so it accepts connections on
# every interface — the platform container reaches it as http://slot:4100.
# `exec`, so that node itself, not the shell, receives the container's SIGTERM.
CMD ["sh", "-c", "exec node --disable-warning=ExperimentalWarning --experimental-strip-types tools/lambda-local/index.ts .lambda/$RFS_GAME"]

# STEP 95: Viking Raid's slot service, for compose.yaml only. No deployment builds this
# stage: production sets RFS_SERVICE, and nothing sets it to `viking`.
FROM build AS viking
WORKDIR /repo/games/viking-raid/service
EXPOSE 4110
CMD ["node", "dist/index.js"]

FROM build AS platform
WORKDIR /repo/services/platform
EXPOSE 4000
CMD ["node", "dist/index.js"]

FROM nginx:1.27-alpine AS client
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/client/dist /usr/share/nginx/html
EXPOSE 80

# The image a build WITHOUT `--target` produces: the stage named by RFS_SERVICE
# (see the header). Last on purpose — Docker builds the last stage by default.
FROM ${RFS_SERVICE}

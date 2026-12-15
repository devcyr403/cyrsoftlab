# Site Next.js. Contexte de construction : racine du dépôt.
# Cible « dev » : serveur de développement (code monté). Cible « prod » : build autonome.

FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/tokens/package.json packages/tokens/
# Le script prepare des tokens a besoin de ses sources et du design system.
COPY packages/tokens/ packages/tokens/
COPY design-system/project/tokens.json design-system/project/
RUN pnpm install --frozen-lockfile

FROM deps AS dev
EXPOSE 3000
CMD ["sh", "-c", "pnpm tokens && pnpm --filter @cyrsoftlab/web dev"]

FROM deps AS build
# Les variables NEXT_PUBLIC_* sont figées dans le site au moment du build (deploy.yml les passe).
ARG NEXT_PUBLIC_SITE_URL=
ARG NEXT_PUBLIC_CONTACT_EMAIL=
ARG NEXT_PUBLIC_CONTACT_WHATSAPP=
ARG NEXT_PUBLIC_CONTACT_PHONE=
ARG NEXT_PUBLIC_CONTACT_CITY=
ARG NEXT_PUBLIC_LEGAL_NAME=
ARG NEXT_PUBLIC_LEGAL_ADDRESS=
ARG NEXT_PUBLIC_LEGAL_ID=
ARG NEXT_PUBLIC_PUBLISHER=
ARG NEXT_PUBLIC_HOST_NAME=
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL \
    NEXT_PUBLIC_CONTACT_WHATSAPP=$NEXT_PUBLIC_CONTACT_WHATSAPP \
    NEXT_PUBLIC_CONTACT_PHONE=$NEXT_PUBLIC_CONTACT_PHONE \
    NEXT_PUBLIC_CONTACT_CITY=$NEXT_PUBLIC_CONTACT_CITY \
    NEXT_PUBLIC_LEGAL_NAME=$NEXT_PUBLIC_LEGAL_NAME \
    NEXT_PUBLIC_LEGAL_ADDRESS=$NEXT_PUBLIC_LEGAL_ADDRESS \
    NEXT_PUBLIC_LEGAL_ID=$NEXT_PUBLIC_LEGAL_ID \
    NEXT_PUBLIC_PUBLISHER=$NEXT_PUBLIC_PUBLISHER \
    NEXT_PUBLIC_HOST_NAME=$NEXT_PUBLIC_HOST_NAME
COPY apps/web/ apps/web/
# public/ peut être vide (robots.txt et sitemap.xml sont générés) : l'étape prod le copie quand même.
RUN mkdir -p apps/web/public && pnpm tokens && pnpm --filter @cyrsoftlab/web build

FROM node:24-alpine AS prod
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=app:app /app/apps/web/public ./apps/web/public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "apps/web/server.js"]

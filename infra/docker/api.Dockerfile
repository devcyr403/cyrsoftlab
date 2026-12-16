# API Django. Contexte de construction : racine du dépôt.
# Cible « dev » : runserver avec rechargement (code monté). Cible « prod » : Gunicorn + Uvicorn.

FROM python:3.13-slim AS base
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /bin/
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1 \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH=/opt/venv/bin:$PATH \
    DESIGN_TOKENS_PATH=/app/design/tokens.json
WORKDIR /app
COPY apps/api/pyproject.toml apps/api/uv.lock ./

FROM base AS dev
RUN uv sync --frozen
EXPOSE 8000
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py runserver 0.0.0.0:8000"]

FROM base AS prod
RUN uv sync --frozen --no-dev
COPY apps/api/ ./
COPY design-system/project/tokens.json /app/design/tokens.json
ENV DJANGO_SETTINGS_MODULE=config.settings.prod
# collectstatic n'a besoin ni de la base ni de Redis : valeurs factices limitées à cette étape.
RUN DJANGO_SECRET_KEY=construction DATABASE_URL=sqlite:////tmp/construction.db REDIS_URL=redis://localhost:6379/0 \
    python manage.py collectstatic --noinput
# /app/media : images envoyées dans l'admin (volume). Créé ici pour que le volume appartienne à app.
RUN useradd --system --create-home --uid 1000 app && mkdir -p /app/media && chown -R app /app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4).status == 200 else 1)"
CMD ["gunicorn", "config.asgi:application", "-k", "uvicorn_worker.UvicornWorker", "--bind", "0.0.0.0:8000", "--workers", "3", "--access-logfile", "-"]

# syntax=docker/dockerfile:1.7

FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app/src

WORKDIR /app

ARG INSTALL_VOICE_DEPS=false

COPY pyproject.toml ./
COPY src ./src

RUN if [ "$INSTALL_VOICE_DEPS" = "true" ]; then \
      pip install --no-cache-dir ".[voice]"; \
    else \
      pip install --no-cache-dir .; \
    fi

RUN useradd --create-home --shell /bin/sh ducky \
  && chown -R ducky:ducky /app

USER ducky

CMD ["python", "-m", "ducky_agent.agent.worker", "dev"]

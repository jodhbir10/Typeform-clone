FROM python:3.12.16-slim
WORKDIR /app
RUN python -m pip install --no-cache-dir uv==0.13.13
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY app ./app
COPY migrations ./migrations
COPY alembic.ini start.sh ./
ENV PATH="/app/.venv/bin:$PATH"
CMD ["sh", "start.sh"]

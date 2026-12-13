from alembic import context

from app import models  # noqa: F401 -- register tables on Base.metadata
from app.database import Base, engine, make_engine

# Tests can supply a temporary database without changing application configuration.
test_url = context.config.get_main_option("sqlalchemy.url")
target = make_engine(test_url) if test_url else engine
with target.connect() as connection:
    context.configure(
        connection=connection, target_metadata=Base.metadata, render_as_batch=True
    )
    with context.begin_transaction():
        context.run_migrations()
    connection.commit()

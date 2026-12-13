from typing import Annotated

from fastapi import Depends, Query
from sqlalchemy.orm import Session

from app.database import get_session

Database = Annotated[Session, Depends(get_session)]
Revision = Annotated[
    int,
    Query(
        ge=0, lt=2**63 - 1, description="Current draft_revision returned by the server"
    ),
]

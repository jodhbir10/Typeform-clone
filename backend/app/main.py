from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException

from app import exceptions
from app.config import settings
from app.routers import forms, health, questions

app = FastAPI(title="Formora API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
app.include_router(health.router, prefix="/api/v1")
app.include_router(forms.router, prefix="/api/v1")
app.include_router(questions.router, prefix="/api/v1")

app.exception_handler(exceptions.ApiError)(exceptions.api_error)
app.exception_handler(RequestValidationError)(exceptions.validation_error)
app.exception_handler(HTTPException)(exceptions.http_error)
app.exception_handler(Exception)(exceptions.server_error)

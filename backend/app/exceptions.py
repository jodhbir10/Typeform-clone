import sqlite3

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, field: str | None = None):
        self.status = status
        self.code = code
        self.message = message
        self.field = field


def invalid(field: str, message: str) -> ApiError:
    return ApiError(422, "VALIDATION_ERROR", message, field)


def missing(resource: str) -> ApiError:
    return ApiError(404, "NOT_FOUND", f"{resource} not found.")


def api_error(request: Request, exc: ApiError) -> JSONResponse:
    errors = [{"field": exc.field, "message": exc.message}] if exc.field else []
    return JSONResponse(
        {"code": exc.code, "message": exc.message, "errors": errors},
        status_code=exc.status,
    )


def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = []
    for error in exc.errors():
        path = error["loc"]
        field = ".".join(str(part) for part in path[1:]) or str(path[0])
        errors.append({"field": field, "message": error["msg"]})
    return JSONResponse(
        {
            "code": "VALIDATION_ERROR",
            "message": "Check the highlighted fields.",
            "errors": errors,
        },
        status_code=422,
    )


def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        {"code": "HTTP_ERROR", "message": exc.detail, "errors": []},
        status_code=exc.status_code,
        headers=exc.headers,
    )


def server_error(request: Request, exc: Exception) -> JSONResponse:
    if (
        isinstance(exc, OperationalError)
        and isinstance(exc.orig, sqlite3.Error)
        and getattr(exc.orig, "sqlite_errorcode", 0) & 255
        in (
            sqlite3.SQLITE_BUSY,
            sqlite3.SQLITE_LOCKED,
        )
    ):
        return api_error(
            request,
            ApiError(503, "DATABASE_BUSY", "Database busy. Retry your request."),
        )
    return api_error(
        request, ApiError(500, "SERVER_ERROR", "An unexpected error occurred.")
    )

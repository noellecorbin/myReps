# Project Context & Agent Instructions

This repository is a Python backend built with **FastAPI**. Read these conventions before modifying or creating files.

## Tech Stack & Dependencies
- **Language:** Python 3.11+
- **Framework:** FastAPI (use `async def` for I/O-bound routes and dependencies; use standard `def` only for CPU-bound tasks)
- **Validation:** Pydantic v2 (`model_validate`, `model_dump`, `Field`, `ConfigDict`)
- **HTTP Client:** `httpx.AsyncClient` (do not introduce `requests` or `urllib3`)
- **Database / ORM:** SQLAlchemy 2.0 (async) with Alembic for migrations
- **Testing:** `pytest` with `pytest-asyncio` and `httpx.AsyncClient` (`ASGITransport`)

## Architecture & Directory Layout
- `app/main.py`: FastAPI application factory, lifespan events, and global middleware.
- `app/api/v1/`: Versioned APIRouter endpoints grouped by domain.
- `app/schemas/`: Pydantic request and response models (keep separate from ORM models).
- `app/models/`: SQLAlchemy database models.
- `app/services/`: Core business logic (keep route handlers thin; delegate logic here).
- `app/core/config.py`: Settings managed via `pydantic-settings` (`BaseSettings`).
- `tests/`: Mirrors `app/` structure.

## Coding Conventions
- **Type Hints:** Strictly type all function signatures, dependencies, and return values.
- **Dependency Injection:** Use `Annotated[Service, Depends(get_service)]` syntax for FastAPI dependencies.
- **Error Handling:** Raise `HTTPException` in routers or custom domain exceptions mapped via exception handlers in `app/main.py`. Never fail silently in background tasks.
- **Environment Variables:** Never hardcode secrets. Add new variables to `.env.example` and `app/core/config.py`.
- `GOOGLE_CIVIC_API_KEY` — required for `/api/elections` (Google Civic Information API); the endpoint returns 503 without it.

## Development & Verification Commands
Before finishing any task or opening a PR, run the following checks and ensure they pass:
1. **Lint & Format:** `ruff check . && ruff format --check .`
2. **Type Check:** `mypy app`
3. **Run Tests:** `pytest`
4. **Run Server Locally:** `uvicorn app.main:app --reload`

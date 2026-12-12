from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router, go_router
from app.core.config import get_settings
from app.core.database import Base, engine
from app.core.redis import get_cache


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.database_url.startswith("sqlite"):
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    yield
    await get_cache().close()


def create_app() -> FastAPI:
    app = FastAPI(
        title="AmzBugBot MX API",
        version="0.1.0",
        description="Comparador de precios Amazon MX + Mercado Libre y cupones de liquidación",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["system"])
    async def health() -> dict[str, str]:
        return {"status": "ok", "market": "MX"}

    app.include_router(api_router)
    app.include_router(go_router)
    return app


app = create_app()

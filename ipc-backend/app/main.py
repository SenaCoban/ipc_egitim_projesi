"""Entrypoint main."""

import asyncio
from contextlib import asynccontextmanager

import bcrypt
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.v1.router import api_router
from .core.database import async_engine, init_db
from .core.scheduler import scheduler_service

# Compatibility patch for passlib with newer bcrypt versions.
if not hasattr(bcrypt, "__about__"):
    class DummyAbout:
        __version__ = bcrypt.__version__

    bcrypt.__about__ = DummyAbout()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Application lifespan events."""
    loop = asyncio.get_running_loop()
    await loop.run_in_executor(None, init_db)
    await scheduler_service.start()
    yield
    await scheduler_service.stop()
    await async_engine.dispose()


app = FastAPI(
    title="FastAPI Template",
    version="1.0.0",
    lifespan=lifespan,
)

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")
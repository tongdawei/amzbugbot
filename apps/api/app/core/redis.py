from __future__ import annotations

import json
import time
from typing import Any

from redis.asyncio import Redis

from app.core.config import get_settings


class CacheStore:
    """Async cache wrapper using Redis with graceful in-memory fallback for local tests."""

    def __init__(self, redis_url: str) -> None:
        self._redis_url = redis_url
        self._redis: Redis | None = None
        self._redis_available: bool | None = None
        self._memory: dict[str, tuple[float, str]] = {}

    async def _get_redis(self) -> Redis | None:
        if self._redis_available is False:
            return None
        if self._redis is None:
            try:
                client = Redis.from_url(
                    self._redis_url,
                    encoding="utf-8",
                    decode_responses=True,
                    socket_connect_timeout=1.0,
                    socket_timeout=1.0,
                )
                await client.ping()
                self._redis = client
                self._redis_available = True
            except Exception:
                self._redis_available = False
                return None
        return self._redis

    async def get_json(self, key: str) -> Any | None:
        client = await self._get_redis()
        if client is not None:
            try:
                raw = await client.get(key)
                return json.loads(raw) if raw else None
            except Exception:
                pass
        entry = self._memory.get(key)
        if not entry:
            return None
        expires_at, raw = entry
        if expires_at < time.monotonic():
            self._memory.pop(key, None)
            return None
        return json.loads(raw)

    async def set_json(self, key: str, value: Any, ttl_seconds: int) -> None:
        raw = json.dumps(value, default=str)
        client = await self._get_redis()
        if client is not None:
            try:
                await client.set(key, raw, ex=ttl_seconds)
                return
            except Exception:
                pass
        self._memory[key] = (time.monotonic() + ttl_seconds, raw)

    async def set_if_absent(self, key: str, ttl_seconds: int) -> bool:
        client = await self._get_redis()
        if client is not None:
            try:
                return bool(await client.set(key, "1", ex=ttl_seconds, nx=True))
            except Exception:
                pass
        now = time.monotonic()
        entry = self._memory.get(key)
        if entry and entry[0] > now:
            return False
        self._memory[key] = (now + ttl_seconds, "1")
        return True

    async def close(self) -> None:
        if self._redis is not None:
            await self._redis.aclose()
            self._redis = None
            self._redis_available = None


_cache_store: CacheStore | None = None


def get_cache() -> CacheStore:
    global _cache_store
    if _cache_store is None:
        _cache_store = CacheStore(get_settings().redis_url)
    return _cache_store

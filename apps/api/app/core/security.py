import hashlib
import hmac
import secrets
from fastapi import Header, HTTPException, Request, status

from app.core.config import get_settings


def hash_client_value(value: str) -> str:
    salt = get_settings().ip_hash_salt.encode("utf-8")
    return hmac.new(salt, value.encode("utf-8"), hashlib.sha256).hexdigest()[:32]


def extract_client_hashes(request: Request) -> tuple[str, str]:
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[0].strip() if forwarded else (
        request.client.host if request.client else "unknown"
    )
    ua = request.headers.get("user-agent", "unknown")
    return hash_client_value(ip), hash_client_value(ua)


def generate_short_code(length: int = 8) -> str:
    alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
    return "".join(secrets.choice(alphabet) for _ in range(length))


def generate_lookup_token() -> str:
    return f"MX-{secrets.token_hex(4).upper()}"


async def require_admin(
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
) -> None:
    expected = get_settings().admin_api_key
    if not x_admin_key or not secrets.compare_digest(x_admin_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Admin-Key",
        )

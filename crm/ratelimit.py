"""Small in-memory request limit. Counts are per server process."""

from collections import deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request

from .config import settings

_hits: dict[str, deque[float]] = {}
_lock = Lock()


def client_ip(request: Request) -> str:
    header = settings().client_ip_header
    if header and request.headers.get(header):
        return request.headers[header].strip()[:64]
    return request.client.host if request.client else "unknown"


def limit(key: str, max_hits: int, seconds: int) -> None:
    now = monotonic()
    with _lock:
        if len(_hits) > 10_000:
            _hits.clear()
        hits = _hits.setdefault(key, deque())
        while hits and hits[0] <= now - seconds:
            hits.popleft()
        if len(hits) >= max_hits:
            raise HTTPException(
                429,
                "Urinishlar juda ko‘p. Birozdan keyin qayta urinib ko‘ring.",
                headers={"Retry-After": str(int(seconds - (now - hits[0])) + 1)},
            )
        hits.append(now)


def reset() -> None:
    with _lock:
        _hits.clear()

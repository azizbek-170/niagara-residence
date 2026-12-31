"""Xotiradagi oddiy so'rov cheklovi: OpenRouter xarajatini cheklaydi.

Hisob har bir server jarayonida alohida yuritiladi va qayta ishga tushganda nolga qaytadi.
"""

from collections import deque
from time import monotonic


class RateLimit:
    def __init__(self, max_hits: int, seconds: float) -> None:
        self.max_hits = max_hits
        self.seconds = seconds
        self._hits: deque[float] = deque()

    def retry_after(self) -> int:
        """0 bo'lsa so'rovga ruxsat, aks holda necha soniya kutish kerakligi."""
        now = monotonic()
        while self._hits and self._hits[0] <= now - self.seconds:
            self._hits.popleft()
        if len(self._hits) >= self.max_hits:
            return int(self.seconds - (now - self._hits[0])) + 1
        return 0

    def hit(self) -> None:
        self._hits.append(monotonic())

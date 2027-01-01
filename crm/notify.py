"""Tell the sales team about a new lead in Telegram. Off until both settings are given."""

import json
import logging
from urllib.request import Request, urlopen

from .config import settings

logger = logging.getLogger("crm.notify")


def new_lead(lead_id: int, full_name: str, phone: str, apartment: str) -> None:
    token = settings().telegram_bot_token.get_secret_value()
    chat_id = settings().telegram_chat_id
    if not token or not chat_id:
        return
    text = f"Yangi ariza №{lead_id}\n{full_name}\n{phone}\n{apartment}"
    request = Request(
        f"https://api.telegram.org/bot{token}/sendMessage",
        data=json.dumps({"chat_id": chat_id, "text": text}).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=10):
            pass
    except Exception as exc:
        # The address holds the token, so only the error type is logged. The lead is saved.
        logger.error("lead_notification_failed lead_id=%s type=%s", lead_id, type(exc).__name__)

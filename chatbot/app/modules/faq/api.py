from secrets import compare_digest

from fastapi import APIRouter, HTTPException, Request

from app.modules.faq.excel import FaqFileError
from app.modules.faq.openrouter import ModelTimedOut, ModelUnavailable
from app.modules.faq.schemas import AnswerResponse, Question
from app.modules.faq.service import AskFaq

router = APIRouter(prefix="/api", tags=["FAQ"])


@router.post("/ask")
async def ask(data: Question, request: Request) -> AnswerResponse:
    # Kalitsiz so'rov chegarani sarflamasligi uchun avval kalit tekshiriladi.
    key = request.app.state.api_key
    if key and not compare_digest(request.headers.get("x-api-key", "").encode(), key.encode()):
        raise HTTPException(401, "Ruxsat yo‘q.")
    limits = request.app.state.limits
    wait = max(limit.retry_after() for limit in limits)
    if wait:
        raise HTTPException(429, "So‘rovlar ko‘p.", headers={"Retry-After": str(wait)})
    for limit in limits:
        limit.hit()
    faq: AskFaq = request.app.state.faq
    try:
        return await faq.execute(data.question, data.history)
    except FaqFileError as exc:
        raise HTTPException(503, "FAQ manbasini o‘qib bo‘lmadi.") from exc
    except ModelTimedOut as exc:
        raise HTTPException(504, "Model javobi vaqtida kelmadi.") from exc
    except ModelUnavailable as exc:
        raise HTTPException(502, "Modeldan tekshirilgan javob olinmadi.") from exc

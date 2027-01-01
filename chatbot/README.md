# Niagara Residence — AI yordamchi (chatbot)

Saytdagi chat oynasining backendi: **FastAPI + Excel bilim jadvali + OpenRouter modeli**.
Javob faqat `data/niagara-faq.xlsx` dagi ma'lumotdan beriladi va manbasi (Excel katagi + havola)
chatda ko'rsatiladi.

## Tuzilma

| Yo'l | Nima |
| --- | --- |
| `data/niagara-faq.xlsx` | Bilim jadvali. `FAQ` varag'i, sarlavhalar `B5:J5`, ma'lumot 6-qatordan |
| `app/modules/faq/excel.py` | Jadvalni o'qiydi va tekshiradi |
| `app/modules/faq/openrouter.py` | Model bilan ishlash va tizim ko'rsatmasi |
| `app/main.py` | FastAPI ilovasi, `/health` va `/health/live` |
| `profiles/catalog.json` | Model parametrlari (temperature va h.k.) |
| `tests/test_api.py` | Testlar (OpenRouter soxta, kalit kerak emas) |

Frontend qismi `../frontend/src/features/chat/` va `../frontend/src/app/api/` ichida.

## Bilim jadvalini tahrirlash

Excel'ni ochib, qatorni o'zgartiring va saqlang — **serverni qayta ishga tushirish shart emas**,
keyingi savolda yangi javob keladi.

Ustunlar: `ID, Tur, Model, Kalit so'zlar, Savol, Operator javobi, Rasmiy manba, Bo'lim, Tekshirilgan sana`.

- Javob matni — `G` ustuni, havola — `H` ustuni (faqat `https://`).
- Har bir `ID` yagona bo'lishi kerak.
- Bo'sh katak qolmasin, aks holda `/health` 503 qaytaradi.

## Mahalliy ishga tushirish

1. `env.example` dan nusxa olib `.env` yarating va `OPENROUTER_TOKEN` ni yozing.
   Kalitni **hech qachon** kodga yoki git'ga yozmang.
2. Ikkala servisni birga ko'tarish:

```
uv run --no-project start.py
```

API — http://127.0.0.1:8013, sayt — http://127.0.0.1:3000.

Faqat backend kerak bo'lsa:

```
uv run uvicorn app.main:create_app --factory --port 8013
```

## Tekshirish

```
uv run --locked pytest -q
uv run --locked ruff check
```

## API shartnomasi

- `POST /api/ask` → `{question (<=500), history[<=10 {question, answer}]}`
  javob: `{status: found|not_found, answer, sources[], usage}`
- `GET /health` — Excel o'qilsa 200, bo'lmasa 503
- `GET /health/live` — har doim 200 (uxlab qolmaslik uchun ping manzili)

## Render'ga joylash

### 0. CRM (ariza formasi ishlashi uchun shart)

Saytdagi ariza CRM API'ga yuboriladi. CRM bo'lmasa, mijoz arizasi hech qayerga tushmaydi.

1. Render'da PostgreSQL bazasi yarating.
2. Web Service: Language **Docker**, Root Directory bo'sh (ildizdagi `Dockerfile`).
3. Environment: `DATABASE_URL` (Internal URL, boshi `postgresql+psycopg://` qilib), `JWT_SECRET`
   (kamida 40 tasodifiy belgi), `ENVIRONMENT=production`, `CORS_ORIGINS=["https://<sayt-manzili>"]`,
   `ADMIN_PASSWORD` (kamida 12 belgi), `PORT=8001`, `CLIENT_IP_HEADER=cf-connecting-ip`
   (busiz barcha mehmonlar bitta manzil hisoblanib, ariza cheklovi hammaga umumiy bo'ladi).
   Telegram xabari uchun: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
4. Docker Command:
   `sh -c "alembic upgrade head && python -m crm.first_start && uvicorn crm.main:app --host 0.0.0.0 --port 8001"`
5. Sayt xizmatiga `NEXT_PUBLIC_API_BASE_URL=https://<crm-manzili>` qo'shib, qayta build qiling.

`crm.first_start` faqat birinchi marta yozadi: kompaniya, 68 xonadon va `admin` foydalanuvchisi.
Namuna mijozlar qo'shilmaydi. Haqiqiy bron/sotilgan holatlar CRM'ga kiritilgach,
`frontend/src/components/landing/site.ts` da `showAvailability: true` qiling.
Render'ning bepul bazasi muddatli — haqiqiy arizalar uchun pullik tarifni ko'ring.

### Chatbot va sayt

Ikkita alohida xizmat. **Language keyin o'zgarmaydi**, avval to'g'ri tanlang.

| Xizmat | Language | Root | Build | Start |
| --- | --- | --- | --- | --- |
| Backend | Python 3 | `chatbot` | `uv sync --frozen && uv cache prune --ci` | `uv run --no-sync uvicorn app.main:create_app --factory --host 0.0.0.0 --port $PORT` |
| Sayt | Node | `frontend` | `npm ci && npm run build` | `npm run start` |

1. **Avval backend.** Environment: `OPENROUTER_TOKEN`, `OPENROUTER_MODEL`, `PYTHON_VERSION=3.14`,
   `CHATBOT_API_KEY` (uzun tasodifiy qiymat).
   Health Check Path: `/health/live`. Qiymatlarni xizmatning **o'z** Environment bo'limiga yozing.
2. Backend `/health` da `{"status":"ok"}` bergach, saytni yarating:
   `CHATBOT_API_URL` = backend manzili (oxirida `/` yo'q), `NODE_VERSION=22`,
   `CHATBOT_API_KEY` (backenddagi bilan bir xil), `CLIENT_IP_HEADER=cf-connecting-ip`,
   `NEXT_PUBLIC_SITE_URL` = saytning o'z manzili.
3. Manzilni qo'lda yozmang — Render'dan nusxalang.
4. Bepul xizmat 15 daqiqada uxlaydi. cron-job.org'dan har 10 daqiqada backend `/health/live`
   va sayt `/api/health` ni ping qiling. Bosh sahifani ping qilmang.

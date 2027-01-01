# Niagara Residence

Yangibozordagi «Niagara Residence» turar joy majmuasi uchun sayt, AI yordamchi va CRM.

- **Sayt** — xonadon tanlash, 3D maket, xonadon ichida yurib ko'rish, bo'lib to'lash
  kalkulyatori, ariza formasi (o'zbek va rus tillarida).
- **AI yordamchi** — Excel bilim jadvali asosida javob beradi, o'zbekcha ovozli rejimi bor.
- **CRM** — arizalar, xonadonlar, foydalanuvchilar va audit uchun FastAPI + PostgreSQL API.

## Tuzilma

| Papka | Nima | Texnologiya |
| --- | --- | --- |
| [`frontend/`](frontend) | Sayt | Next.js 16, React 19, three.js |
| [`chatbot/`](chatbot) | AI yordamchi backendi ([batafsil](chatbot/README.md)) | FastAPI, OpenRouter |
| [`crm/`](crm), [`migrations/`](migrations) | CRM API | FastAPI, SQLModel, Alembic, PostgreSQL |
| [`tests/`](tests) | CRM testlari | pytest |

## Ishga tushirish

Kerak bo'ladi: [uv](https://docs.astral.sh/uv/), Node.js 22+, CRM uchun PostgreSQL.
Buyruqlar PowerShell'da, loyiha papkasidan boshlab yozilgan.

### Faqat sayt

```powershell
cd frontend
npm ci
npm run dev
```

http://localhost:3000. CRM ishlamasa, sayt o'zidagi maket ma'lumotini ko'rsatadi
(ariza yuborish ishlamaydi).

### Sayt va AI yordamchi

`chatbot/env.example` dan nusxa olib `chatbot/.env` yarating va `OPENROUTER_TOKEN` ni yozing.
Sayt kutubxonalari o'rnatilgach:

```powershell
cd chatbot
uv run --no-project start.py
```

Sayt — http://127.0.0.1:3000, chatbot API — http://127.0.0.1:8013.

### CRM

`.env.example` dan nusxa olib `.env` yarating: `DATABASE_URL` va `JWT_SECRET`
(kamida 40 tasodifiy belgi).

Namuna ma'lumotlar bilan sinash (alohida `crm_demo` bazasi):

```powershell
uv sync --locked
```

```powershell
uv run python -m crm.demo setup
```

```powershell
uv run python -m crm.demo serve
```

API — http://127.0.0.1:8001. Demo loginlar va parol `.demo-login.txt` fayliga yoziladi
(git'ga tushmaydi).

CRM paneli saytning `/crm` manzilida ochiladi.

**Bron va sotuv.** «Xonadonlar» bo'limida sotuvchi xonadonni bron qiladi yoki bronni bekor qiladi.
Bron qilingan xonadonning arizasini «Sotildi»ga o'tkazsa, xonadon ham sotilgan bo'ladi. Arizasiz
sotuvni belgilash va sotuvni bekor qilish faqat admin uchun.

**Telegram xabari.** `TELEGRAM_BOT_TOKEN` va `TELEGRAM_CHAT_ID` to'ldirilsa, har bir yangi arizada
mijoz ismi va telefoni shu chatga yuboriladi.

Bo'sh haqiqiy baza uchun: `uv run alembic upgrade head`, keyin `uv run python -m crm.bootstrap`
(kompaniyaning birinchi adminini so'rab yaratadi).

`POST /api/v1/auth/refresh` refresh tokenni yangilaydi; eski token qayta ishlatilsa,
o'sha login sessiyasi bekor qilinadi.

## Tekshirish

```powershell
cd frontend; npm run typecheck; npm run lint; npm test; npm run build
```

```powershell
cd chatbot; uv run --locked pytest -q; uv run --locked ruff check
```

CRM testlari PostgreSQL talab qiladi va `crm_test` bazasini **har safar tozalaydi**:

```powershell
uv run pytest tests -q
```

## Joylash

Render'ga joylash qadamlari (CRM, chatbot, sayt): [chatbot/README.md](chatbot/README.md#renderga-joylash).
Kalit va parollar faqat `.env` va Render Environment'da saqlanadi.

Har bir `push` va pull request'da GitHub Actions shu tekshiruvlarni ishga tushiradi
(`.github/workflows/ci.yml`).

## Ommaga chiqarishdan oldin

- **Rasmlar** (`frontend/public/niagara/`) quruvchining renderlari, aparto.uz'dan olingan.
  Ulardan foydalanishga ruxsat kerak.
- **Narx va rejalar** ochiq manbalardan yig'ilgan (2026-yil dekabr). Savdo bo'limi bilan tekshiring.
  Ular `frontend/src/shared/demo-apartments.ts`, `crm/demo.py` va chatbot Excel jadvalida turadi.
- **3D maket va mebellar** — namuna, loyiha chizmasi emas.
- **Bo'sh/bron/sotilgan holatlari** yashirilgan. Haqiqiy ro'yxat CRM'ga kiritilgach,
  `frontend/src/components/landing/site.ts` da `showAvailability: true` qiling.
- **Telefon va ijtimoiy tarmoqlar** hali `site.ts` ga kiritilmagan.

## Litsenziya

[MIT](LICENSE) — kod uchun. Rasmlarga tegishli emas.

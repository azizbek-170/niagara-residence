"""Local demo: a separate ``crm_demo`` database with sample data.

    python -m crm.demo setup   # create the database, migrate, add sample data
    python -m crm.demo serve   # run the API against it on http://127.0.0.1:8001

The database named in .env is never modified; only its server and login are reused.
"""

import os
import secrets
import sys
from datetime import timedelta
from pathlib import Path

import psycopg
from dotenv import dotenv_values
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parent.parent
LOGIN_FILE = ROOT / ".demo-login.txt"
SLUG = "niagara-residence"


def use_database(name: str) -> None:
    """Point the application at another database on the configured server."""
    os.chdir(ROOT)
    source = os.environ.get("DATABASE_URL") or dotenv_values(ROOT / ".env")["DATABASE_URL"]
    url = make_url(source)
    server = url.set(drivername="postgresql", database="postgres")
    with psycopg.connect(
        server.render_as_string(hide_password=False), autocommit=True, connect_timeout=5
    ) as connection:
        if not connection.execute(
            "SELECT 1 FROM pg_database WHERE datname=%s", (name,)
        ).fetchone():
            connection.execute(psycopg.sql.SQL("CREATE DATABASE {}").format(psycopg.sql.Identifier(name)))
    os.environ["DATABASE_URL"] = url.set(database=name).render_as_string(hide_password=False)


def migrate() -> None:
    from alembic import command
    from alembic.config import Config

    command.upgrade(Config(str(ROOT / "alembic.ini")), "head")


# Niagara Residence rejalari (urbo.uz, 2026-yil dekabr holatiga): (xona, maydon m2, narx so'm).
# Frontend'dagi src/shared/demo-apartments.ts bilan bir xil bo'lishi kerak.
PLANS: tuple[tuple[tuple[int, float, int], ...], ...] = (
    (
        (1, 39.6, 554_900_000),
        (1, 39.8, 554_900_000),
        (1, 41.5, 585_900_000),
        (1, 46.8, 593_650_000),
        (2, 51.5, 754_850_000),
        (2, 56.5, 813_750_000),
        (2, 58.1, 838_550_000),
        (2, 64.4, 815_300_000),
        (3, 74.5, 1_095_850_000),
    ),
    (
        (1, 39.7, 556_450_000),
        (1, 41.3, 578_150_000),
        (1, 44.6, 633_950_000),
        (1, 46.8, 666_500_000),
        (2, 56.3, 813_750_000),
        (2, 57.3, 829_250_000),
        (2, 60.8, 812_200_000),
        (2, 67.5, 992_000_000),
    ),
)
# Turar joy qavatlari: bino 5 qavatli, 1-qavatda ko'chadan kiriladigan do'konlar.
RESIDENTIAL_FLOORS = (2, 3, 4, 5)


def demo_apartments(company_id: int, complex_id: int):
    """The same 2 blocks x 4 residential floors x 17 plans the public site draws (68 units)."""
    from .models import Apartment

    for b, plans in enumerate(PLANS):
        for floor in RESIDENTIAL_FLOORS:
            for i, (rooms, area, price) in enumerate(plans):
                unit = i + 1
                status = "available"
                if (b * 3 + floor + unit) % 7 == 0:
                    status = "sold"
                elif (b * 2 + floor * 3 + unit) % 5 == 0:
                    status = "reserved"
                yield Apartment(
                    company_id=company_id,
                    complex_id=complex_id,
                    number=f"{b + 1}{floor}{unit:02d}",
                    rooms=rooms,
                    price_uzs=price,
                    availability=status,
                    block=b + 1,
                    floor=floor,
                    area_m2=area,
                )


def seed(password: str) -> bool:
    """Add sample data once; returns False when it is already there."""
    from sqlmodel import Session, select

    from .auth import passwords
    from .db import engine
    from .identity import Audit, LeadNote, User
    from .models import Company, Complex, Lead, now

    with Session(engine()) as session:
        if session.exec(select(Company).where(Company.slug == SLUG)).first():
            return False
        company = Company(slug=SLUG, name="Niagara Residence")
        session.add(company)
        session.flush()
        complex_ = Complex(company_id=company.id, name="Niagara Residence")
        session.add(complex_)
        session.flush()
        apartments = list(demo_apartments(company.id, complex_.id))
        session.add_all(apartments)

        hashed = passwords.hash(password)
        users = [
            User(company_id=company.id, username=name, password_hash=hashed, role=role)
            for name, role in (
                ("demo.admin", "admin"),
                ("demo.sotuvchi", "seller"),
                ("demo.kuzatuvchi", "viewer"),
            )
        ]
        session.add_all(users)
        session.flush()

        free = [a for a in apartments if a.availability == "available"]
        stages = ["new", "new", "new", "new", "new", "contacted", "contacted",
                  "contacted", "viewing", "viewing", "lost", "won"]
        leads = []
        for i in range(24):
            stage = stages[i % len(stages)]
            created = now() - timedelta(days=(i * 7) % 29, hours=i % 9)
            lead = Lead(
                company_id=company.id,
                apartment_id=free[(i * 5) % len(free)].id,
                full_name=f"Demo mijoz {i + 1:02d}",
                phone=f"+998000000{i + 1:03d}",
                stage=stage,
                source="demo",
                consent_at=created,
            )
            session.add(lead)
            leads.append((lead, stage, created))
        session.flush()
        for lead, stage, created in leads:
            if stage != "new":
                session.add(Audit(company_id=company.id, actor_id=users[1].id,
                                  action=f"lead.stage.{stage}", resource_id=lead.id,
                                  created_at=created + timedelta(hours=2)))
            if stage == "viewing":
                session.add(LeadNote(company_id=company.id, lead_id=lead.id, author_id=users[1].id,
                                     body="Demo eslatma: shanba kuni ko‘rikka keladi.",
                                     created_at=created + timedelta(hours=3)))
        session.commit()
    return True


def setup() -> None:
    migrate()
    password = os.environ.get("DEMO_PASSWORD") or secrets.token_urlsafe(12)
    if not seed(password):
        print("Sample data already exists; nothing changed.")
        return
    LOGIN_FILE.write_text(
        "Demo kirish (faqat crm_demo bazasi)\n"
        "Loginlar: demo.admin, demo.sotuvchi, demo.kuzatuvchi\n"
        f"Parol: {password}\n",
        encoding="utf-8",
    )
    print(f"Sample data added. Logins and password: {LOGIN_FILE.name}")


def main() -> None:
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    if command not in {"setup", "serve"}:
        raise SystemExit("Usage: python -m crm.demo setup|serve")
    use_database("crm_demo")
    if command == "setup":
        setup()
    else:
        import uvicorn

        uvicorn.run("crm.main:app", host="127.0.0.1", port=8001)


if __name__ == "__main__":
    main()

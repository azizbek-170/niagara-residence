"""First start of a real CRM: the company, the 68 apartments and one admin. No sample leads.

    ADMIN_PASSWORD=... python -m crm.first_start

Run after `alembic upgrade head`. Does nothing when the company already exists.
"""

import os

from sqlmodel import Session, select

from .auth import passwords
from .db import engine
from .demo import SLUG, demo_apartments
from .identity import User
from .models import Company, Complex


def bootstrap(password: str) -> bool:
    with Session(engine()) as session:
        if session.exec(select(Company).where(Company.slug == SLUG)).first():
            return False
        company = Company(slug=SLUG, name="Niagara Residence")
        session.add(company)
        session.flush()
        complex_ = Complex(company_id=company.id, name="Niagara Residence")
        session.add(complex_)
        session.flush()
        for apartment in demo_apartments(company.id, complex_.id):
            # Real statuses are set by the sales team; nothing is invented here.
            apartment.availability = "available"
            session.add(apartment)
        session.add(User(company_id=company.id, username="admin",
                         password_hash=passwords.hash(password), role="admin"))
        session.commit()
    return True


def main() -> None:
    password = os.environ.get("ADMIN_PASSWORD", "")
    if len(password) < 12:
        raise SystemExit("Set ADMIN_PASSWORD (at least 12 characters).")
    print("Created." if bootstrap(password) else "Company already exists; nothing changed.")


if __name__ == "__main__":
    main()

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, HTTPException, Path, Query, Request
from sqlmodel import func, select

from . import notify
from .db import SessionDep
from .models import Apartment, Company, Complex, Lead
from .ratelimit import client_ip, limit
from .schemas import ApartmentRead, ComplexRead, LeadCreate, LeadReceipt

router = APIRouter(prefix="/api/v1/companies/{slug}", tags=["Public"])


def company_id(session, slug):
    company = session.exec(select(Company).where(Company.slug == slug)).first()
    if company is None:
        raise HTTPException(404, "Kompaniya topilmadi")
    return company.id


@router.get("/kvartiralar", response_model=list[ApartmentRead])
def apartments(
    slug: str,
    session: SessionDep,
    complex_id: Annotated[int | None, Query(ge=1)] = None,
    rooms: Annotated[int | None, Query(ge=1, le=10)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[ApartmentRead]:
    statement = select(Apartment).where(
        Apartment.company_id == company_id(session, slug)
    )
    if complex_id is not None:
        statement = statement.where(Apartment.complex_id == complex_id)
    if rooms is not None:
        statement = statement.where(Apartment.rooms == rooms)
    items = session.exec(
        statement.order_by(Apartment.id).offset(offset).limit(limit)
    ).all()
    return [ApartmentRead.model_validate(item) for item in items]


@router.get("/kvartiralar/{apartment_id}", response_model=ApartmentRead)
def detail(slug: str, apartment_id: Annotated[int, Path(ge=1)], session: SessionDep):
    item = session.exec(
        select(Apartment).where(
            Apartment.id == apartment_id,
            Apartment.company_id == company_id(session, slug),
        )
    ).first()
    if item is None:
        raise HTTPException(404, "Xonadon topilmadi")
    return item


@router.get("/majmualar", response_model=list[ComplexRead])
def complexes(slug: str, session: SessionDep):
    return session.exec(
        select(Complex)
        .where(Complex.company_id == company_id(session, slug))
        .order_by(Complex.id)
    ).all()


@router.post("/arizalar", response_model=LeadReceipt, status_code=201)
def submit(
    slug: str,
    data: LeadCreate,
    session: SessionDep,
    request: Request,
    background: BackgroundTasks,
):
    limit(f"lead:{client_ip(request)}", 10, 600)
    tenant = company_id(session, slug)
    about = "Umumiy savol"
    if data.apartment_id is not None:
        apartment = session.exec(
            select(Apartment).where(
                Apartment.id == data.apartment_id, Apartment.company_id == tenant
            )
        ).first()
        if apartment is None:
            raise HTTPException(404, "Xonadon topilmadi")
        if apartment.availability != "available":
            raise HTTPException(409, "Xonadon mavjud emas")
        about = f"Xonadon №{apartment.number}"
    # Identical requests wait for each other, so a double click makes one lead.
    key = f"{tenant}:{data.apartment_id}:{data.phone}"
    session.exec(select(func.pg_advisory_xact_lock(func.hashtext(key))))
    existing = session.exec(
        select(Lead).where(
            Lead.company_id == tenant,
            Lead.apartment_id == data.apartment_id,
            Lead.phone == data.phone,
            Lead.stage.in_(("new", "contacted", "viewing")),
        )
    ).first()
    if existing is not None:
        # The internal stage is not shown to the public.
        return LeadReceipt(id=existing.id, stage="new")
    lead = Lead(company_id=tenant, **data.model_dump(exclude={"consent"}))
    session.add(lead)
    session.commit()
    session.refresh(lead)
    background.add_task(notify.new_lead, lead.id, lead.full_name, lead.phone, about)
    return lead

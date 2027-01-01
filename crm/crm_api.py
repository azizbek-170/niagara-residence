from collections import Counter
from datetime import datetime, time, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy.exc import IntegrityError
from sqlmodel import func, or_, select

from .auth import UserDep, WriterDep, passwords
from .db import SessionDep
from .identity import Audit, LeadNote, User
from .models import Apartment, Lead, now
from .schemas import ApartmentRead, LeadRead, NoteCreate, StageChange

router = APIRouter(prefix="/api/v1/crm", tags=["CRM"])
ALLOWED = {
    "new": {"contacted", "lost"},
    "contacted": {"viewing", "lost"},
    "viewing": {"won", "lost"},
    "won": set(),
    "lost": set(),
}
TASHKENT = timezone(timedelta(hours=5))


def read_leads(session, user, leads) -> list[LeadRead]:
    ids = {lead.apartment_id for lead in leads if lead.apartment_id is not None}
    apartments = {
        item.id: ApartmentRead.model_validate(item)
        for item in session.exec(
            select(Apartment).where(
                Apartment.company_id == user.company_id, Apartment.id.in_(ids)
            )
        ).all()
    }
    return [
        LeadRead(
            id=lead.id,
            stage=lead.stage,
            full_name=lead.full_name,
            phone=lead.phone,
            apartment_id=lead.apartment_id,
            version=lead.version,
            source=lead.source,
            created_at=lead.consent_at,
            apartment=apartments.get(lead.apartment_id),
        )
        for lead in leads
    ]


def usernames(session, user) -> dict[int, str]:
    rows = session.exec(select(User).where(User.company_id == user.company_id)).all()
    return {row.id: row.username for row in rows}


def find_lead(session, user, lead_id, *, lock=False):
    query = select(Lead).where(Lead.id == lead_id, Lead.company_id == user.company_id)
    if lock:
        query = query.with_for_update()
    lead = session.exec(query).first()
    if lead is None:
        raise HTTPException(404, "Ariza topilmadi")
    return lead


@router.get("/arizalar", response_model=list[LeadRead])
def leads(
    user: UserDep,
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
    stage: Literal["new", "contacted", "viewing", "won", "lost"] | None = None,
    q: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
    newest: bool = False,
):
    statement = select(Lead).where(Lead.company_id == user.company_id)
    if stage is not None:
        statement = statement.where(Lead.stage == stage)
    if q is not None:
        statement = statement.where(
            or_(
                Lead.full_name.contains(q, autoescape=True),
                Lead.phone.contains(q, autoescape=True),
            )
        )
    order = Lead.id.desc() if newest else Lead.id
    rows = session.exec(statement.order_by(order).offset(offset).limit(limit)).all()
    return read_leads(session, user, rows)


@router.get("/arizalar/{lead_id}", response_model=LeadRead)
def detail(lead_id: int, user: UserDep, session: SessionDep):
    return read_leads(session, user, [find_lead(session, user, lead_id)])[0]


@router.patch("/arizalar/{lead_id}/stage", response_model=LeadRead)
def stage(lead_id: int, data: StageChange, user: WriterDep, session: SessionDep):
    lead = find_lead(session, user, lead_id, lock=True)
    if lead.version != data.expected_version:
        raise HTTPException(409, "Versiya eskirgan; arizani qayta o‘qing")
    if data.stage != lead.stage and data.stage not in ALLOWED[lead.stage]:
        raise HTTPException(409, "Bosqich tartibi noto‘g‘ri")
    if data.stage == "won" and lead.stage != "won":
        # A sale closes only a booked apartment, and marks it sold in the same transaction.
        apartment = session.exec(
            select(Apartment)
            .where(
                Apartment.company_id == user.company_id, Apartment.id == lead.apartment_id
            )
            .with_for_update()
        ).first()
        if apartment is None or apartment.availability != "reserved":
            raise HTTPException(409, "Sotuvni yakunlash uchun avval xonadonni bron qiling")
        apartment.availability = "sold"
        session.add(apartment)
        session.add(
            Audit(
                company_id=user.company_id,
                actor_id=user.id,
                action="apartment.status.sold",
                resource_id=apartment.id,
            )
        )
    lead.stage = data.stage
    lead.version += 1
    session.add(lead)
    session.add(
        Audit(
            company_id=user.company_id,
            actor_id=user.id,
            action="lead.stage." + data.stage,
            resource_id=lead_id,
        )
    )
    session.commit()
    session.refresh(lead)
    return read_leads(session, user, [lead])[0]


@router.get("/arizalar/{lead_id}/history")
def history(lead_id: int, user: UserDep, session: SessionDep):
    lead = find_lead(session, user, lead_id)
    names = usernames(session, user)
    events = [{"type": "created", "at": lead.consent_at, "author": None, "text": lead.source}]
    changes = session.exec(
        select(Audit).where(
            Audit.company_id == user.company_id,
            Audit.resource_id == lead_id,
            Audit.action.startswith("lead.stage."),
        )
    ).all()
    events += [
        {
            "type": "stage",
            "at": row.created_at,
            "author": names.get(row.actor_id),
            "text": row.action.removeprefix("lead.stage."),
        }
        for row in changes
    ]
    notes = session.exec(
        select(LeadNote).where(
            LeadNote.company_id == user.company_id, LeadNote.lead_id == lead_id
        )
    ).all()
    events += [
        {
            "type": "note",
            "at": note.created_at,
            "author": names.get(note.author_id),
            "text": note.body,
        }
        for note in notes
    ]
    return sorted(events, key=lambda event: event["at"])


@router.post("/arizalar/{lead_id}/notes", status_code=201)
def add_note(lead_id: int, data: NoteCreate, user: WriterDep, session: SessionDep):
    find_lead(session, user, lead_id)
    note = LeadNote(
        company_id=user.company_id, lead_id=lead_id, author_id=user.id, body=data.body
    )
    session.add(note)
    session.add(
        Audit(
            company_id=user.company_id,
            actor_id=user.id,
            action="lead.note",
            resource_id=lead_id,
        )
    )
    session.commit()
    session.refresh(note)
    return {"id": note.id, "body": note.body, "created_at": note.created_at}


@router.get("/apartments", response_model=list[ApartmentRead])
def staff_apartments(
    user: UserDep,
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    return session.exec(
        select(Apartment)
        .where(Apartment.company_id == user.company_id)
        .order_by(Apartment.id)
        .offset(offset)
        .limit(limit)
    ).all()


@router.get("/stats")
def stats(user: UserDep, session: SessionDep, days: Annotated[int, Query(ge=1, le=90)] = 30):
    today = now().astimezone(TASHKENT).date()
    first = today - timedelta(days=days - 1)
    since = datetime.combine(first, time.min, TASHKENT)
    rows = session.exec(
        select(Lead.consent_at, Lead.stage, Lead.source).where(
            Lead.company_id == user.company_id, Lead.consent_at >= since
        )
    ).all()
    per_day = Counter(at.astimezone(TASHKENT).date() for at, _, _ in rows)
    stages = Counter(stage for _, stage, _ in rows)
    units = dict(
        session.exec(
            select(Apartment.availability, func.count())
            .where(Apartment.company_id == user.company_id)
            .group_by(Apartment.availability)
        ).all()
    )
    return {
        "generated_at": now(),
        "days": days,
        "total": len(rows),
        "demo": sum(1 for _, _, source in rows if source == "demo"),
        "by_day": [
            {"date": day, "count": per_day[day]}
            for day in (first + timedelta(days=i) for i in range(days))
        ],
        "stages": {key: stages[key] for key in ALLOWED},
        "apartments": {key: units.get(key, 0) for key in ("available", "reserved", "sold")},
    }


class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(pattern=r"^[a-z0-9_.-]{3,80}$")
    password: SecretStr = Field(min_length=12, max_length=128)
    role: Literal["seller", "viewer"]


@router.post("/users", status_code=201)
def create_user(data: UserCreate, user: UserDep, session: SessionDep):
    if user.role != "admin":
        raise HTTPException(403, "Faqat admin")
    new = User(
        company_id=user.company_id,
        username=data.username,
        password_hash=passwords.hash(data.password.get_secret_value()),
        role=data.role,
    )
    session.add(new)
    try:
        session.flush()
        session.add(
            Audit(
                company_id=user.company_id,
                actor_id=user.id,
                action="user.created",
                resource_id=new.id,
            )
        )
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "Username band") from None
    return {"id": new.id, "username": new.username, "role": new.role}


@router.get("/users")
def users(
    user: UserDep, session: SessionDep, limit: Annotated[int, Query(ge=1, le=100)] = 20
):
    if user.role != "admin":
        raise HTTPException(403, "Faqat admin")
    rows = session.exec(
        select(User)
        .where(User.company_id == user.company_id)
        .order_by(User.id)
        .limit(limit)
    ).all()
    return [
        {"id": row.id, "username": row.username, "role": row.role, "active": row.active}
        for row in rows
    ]


@router.get("/audit")
def audit(
    user: UserDep, session: SessionDep, limit: Annotated[int, Query(ge=1, le=100)] = 20
):
    if user.role != "admin":
        raise HTTPException(403, "Faqat admin")
    names = usernames(session, user)
    rows = session.exec(
        select(Audit)
        .where(Audit.company_id == user.company_id)
        .order_by(Audit.id.desc())
        .limit(limit)
    ).all()
    return [{**row.model_dump(), "actor": names.get(row.actor_id)} for row in rows]


@router.post("/users/{user_id}/deactivate", status_code=204)
def deactivate(user_id: int, user: UserDep, session: SessionDep):
    if user.role != "admin":
        raise HTTPException(403, "Faqat admin")
    target = session.exec(
        select(User)
        .where(User.id == user_id, User.company_id == user.company_id)
        .with_for_update()
    ).first()
    if target is None:
        raise HTTPException(404, "Xodim topilmadi")
    if target.role == "admin":
        raise HTTPException(409, "Admin hisobini bu endpoint orqali yopib bo‘lmaydi")
    if target.active:
        target.active = False
        target.credential_version += 1
        session.add(target)
        session.add(
            Audit(
                company_id=user.company_id,
                actor_id=user.id,
                action="user.deactivated",
                resource_id=target.id,
            )
        )
        session.commit()

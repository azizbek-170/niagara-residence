from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlmodel import select

from .auth import WriterDep, require_permission
from .db import SessionDep
from .identity import Audit, User
from .models import Apartment
from .schemas import ApartmentRead

AdminDep = Annotated[User, Depends(require_permission("inventory:write"))]

router = APIRouter(prefix="/api/v1/crm/inventory", tags=["Inventory"])


def admin(user):
    if user.role != "admin":
        raise HTTPException(403, "Faqat admin")


class PriceChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    price_uzs: int = Field(gt=0, le=10**15)
    expected_price_uzs: int = Field(gt=0)


@router.patch("/apartments/{apartment_id}/price", response_model=ApartmentRead)
def change_price(
    apartment_id: int, data: PriceChange, user: AdminDep, session: SessionDep
):
    admin(user)
    item = session.exec(
        select(Apartment)
        .where(Apartment.id == apartment_id, Apartment.company_id == user.company_id)
        .with_for_update()
    ).first()
    if item is None:
        raise HTTPException(404, "Xonadon topilmadi")
    if item.availability != "available" or item.price_uzs != data.expected_price_uzs:
        raise HTTPException(409, "Holat yoki narx o‘zgargan; katalogni qayta o‘qing")
    item.price_uzs = data.price_uzs
    session.add(item)
    session.add(
        Audit(
            company_id=user.company_id,
            actor_id=user.id,
            action="apartment.price_changed",
            resource_id=item.id,
        )
    )
    session.commit()
    session.refresh(item)
    return item


Availability = Literal["available", "reserved", "sold"]
# Sellers book and release; only an admin records a sale without a lead or undoes one.
TRANSITIONS = {
    ("available", "reserved"): {"admin", "seller"},
    ("reserved", "available"): {"admin", "seller"},
    ("reserved", "sold"): {"admin"},
    ("sold", "available"): {"admin"},
}


class StatusChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    availability: Availability
    expected_availability: Availability


@router.patch("/apartments/{apartment_id}/status", response_model=ApartmentRead)
def change_status(
    apartment_id: int, data: StatusChange, user: WriterDep, session: SessionDep
):
    item = session.exec(
        select(Apartment)
        .where(Apartment.id == apartment_id, Apartment.company_id == user.company_id)
        .with_for_update()
    ).first()
    if item is None:
        raise HTTPException(404, "Xonadon topilmadi")
    if item.availability != data.expected_availability:
        raise HTTPException(409, "Holat o‘zgargan; ro‘yxatni yangilang")
    roles = TRANSITIONS.get((item.availability, data.availability))
    if roles is None:
        raise HTTPException(409, "Holatni bunday o‘zgartirib bo‘lmaydi")
    if user.role not in roles:
        raise HTTPException(403, "Faqat admin")
    item.availability = data.availability
    session.add(item)
    session.add(
        Audit(
            company_id=user.company_id,
            actor_id=user.id,
            action="apartment.status." + data.availability,
            resource_id=item.id,
        )
    )
    session.commit()
    session.refresh(item)
    return item

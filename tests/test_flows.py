from concurrent.futures import ThreadPoolExecutor

from sqlmodel import Session

from crm import public
from crm.auth import passwords
from crm.config import settings
from crm.db import engine
from crm.identity import User
from crm.models import Company

from .conftest import PASSWORD

PUBLIC = "/api/v1/companies/niagara-residence"
CRM = "/api/v1/crm"


def apartments(client) -> list[dict]:
    return client.get(f"{PUBLIC}/kvartiralar", params={"limit": 100}).json()


def submit(client, apartment_id, phone="+998901112233"):
    body = {"full_name": "Test Xaridor", "phone": phone, "consent": True}
    if apartment_id is not None:
        body["apartment_id"] = apartment_id
    return client.post(f"{PUBLIC}/arizalar", json=body)


def test_public_lead_reaches_the_crm(client, login):
    units = apartments(client)
    assert len(units) == 68
    assert {unit["block"] for unit in units} == {1, 2}
    free = next(unit for unit in units if unit["availability"] == "available")

    first = submit(client, free["id"])
    assert first.status_code == 201
    again = submit(client, free["id"])
    assert again.json()["id"] == first.json()["id"]

    newest = client.get(
        f"{CRM}/arizalar", params={"newest": True}, headers=login("demo.sotuvchi")
    ).json()[0]
    assert newest["id"] == first.json()["id"]
    assert newest["source"] == "web"
    assert newest["apartment"]["number"] == free["number"]


def test_simultaneous_submissions_make_one_lead(client, login):
    free = next(unit for unit in apartments(client) if unit["availability"] == "available")
    with ThreadPoolExecutor(max_workers=5) as pool:
        ids = {r.json()["id"] for r in pool.map(lambda _: submit(client, free["id"]), range(5))}
    assert len(ids) == 1


def test_public_form_rules(client):
    sold = next(unit for unit in apartments(client) if unit["availability"] == "sold")
    assert submit(client, sold["id"]).status_code == 409
    assert submit(client, None).status_code == 201
    assert submit(client, None, phone="abcdefg").status_code == 422
    for number in range(20):
        response = submit(client, None, phone=f"+99890000{number:04d}")
    assert response.status_code == 429


def test_stages_notes_and_history(client, login):
    seller = login("demo.sotuvchi")
    lead_id = submit(client, None).json()["id"]
    url = f"{CRM}/arizalar/{lead_id}"

    def move(stage, version):
        return client.patch(
            f"{url}/stage", json={"stage": stage, "expected_version": version}, headers=seller
        )

    assert move("contacted", 1).status_code == 200
    assert move("viewing", 1).status_code == 409  # stale version
    assert move("won", 2).status_code == 409  # not the next step
    assert move("viewing", 2).status_code == 200
    assert move("won", 3).status_code == 409  # sales need a booking confirmation

    assert client.post(f"{url}/notes", json={"body": "  "}, headers=seller).status_code == 422
    assert client.post(f"{url}/notes", json={"body": "Ertaga"}, headers=seller).status_code == 201
    history = client.get(f"{url}/history", headers=seller).json()
    assert [event["type"] for event in history] == ["created", "stage", "stage", "note"]
    assert history[-1]["text"] == "Ertaga"
    assert history[-1]["author"] == "demo.sotuvchi"


def test_roles(client, login):
    lead_id = submit(client, None).json()["id"]
    viewer, seller, admin = login("demo.kuzatuvchi"), login("demo.sotuvchi"), login("demo.admin")
    url = f"{CRM}/arizalar/{lead_id}"
    assert client.get(url, headers=viewer).status_code == 200
    move = {"stage": "contacted", "expected_version": 1}
    assert client.patch(f"{url}/stage", json=move, headers=viewer).status_code == 403
    assert client.post(f"{url}/notes", json={"body": "x"}, headers=viewer).status_code == 403
    assert client.get(f"{CRM}/audit", headers=seller).status_code == 403
    journal = client.get(f"{CRM}/audit", headers=admin)
    assert journal.status_code == 200
    assert all(row["actor"] for row in journal.json())


def test_other_company_sees_nothing(client, login):
    lead_id = submit(client, None).json()["id"]
    with Session(engine()) as session:
        other = Company(slug="boshqa", name="Boshqa")
        session.add(other)
        session.flush()
        session.add(
            User(company_id=other.id, username="boshqa.admin",
                 password_hash=passwords.hash(PASSWORD), role="admin")
        )
        session.commit()
    headers = login("boshqa.admin")
    url = f"{CRM}/arizalar/{lead_id}"
    assert client.get(url, headers=headers).status_code == 404
    assert client.get(f"{url}/history", headers=headers).status_code == 404
    assert client.post(f"{url}/notes", json={"body": "x"}, headers=headers).status_code == 404
    assert client.get(f"{CRM}/arizalar", headers=headers).json() == []
    assert client.get(f"{CRM}/stats", headers=headers).json()["total"] == 0


def test_stats_agree_with_each_other(client, login):
    stats = client.get(f"{CRM}/stats", params={"days": 30}, headers=login("demo.admin")).json()
    assert stats["total"] == sum(day["count"] for day in stats["by_day"])
    assert stats["total"] == sum(stats["stages"].values())
    assert len(stats["by_day"]) == 30
    assert sum(stats["apartments"].values()) == 68


def test_sessions(client):
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer soxta"}).status_code == 401
    pair = client.post(
        "/api/v1/auth/login", data={"username": "demo.admin", "password": PASSWORD}
    ).json()
    token = {"refresh_token": pair["refresh_token"]}
    assert client.post("/api/v1/auth/logout", json=token).status_code == 204
    assert client.post("/api/v1/auth/refresh", json=token).status_code == 401


def test_password_guessing_is_limited(client):
    for _ in range(10):
        client.post("/api/v1/auth/login", data={"username": "demo.admin", "password": "xato"})
    response = client.post(
        "/api/v1/auth/login", data={"username": "demo.admin", "password": PASSWORD}
    )
    assert response.status_code == 429


def test_internal_error_keeps_cors_headers(client, monkeypatch):
    def broken(*_):
        raise RuntimeError("boom")

    monkeypatch.setattr(public, "company_id", broken)
    response = client.get(f"{PUBLIC}/kvartiralar", headers={"Origin": "http://localhost:3000"})
    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_fake_endpoints_are_gone(client):
    assert client.get("/api/v1/audit-logs").status_code == 404
    assert client.post("/api/v1/deals/1/close-sale", json={}).status_code == 404


def test_booking_and_sale(client, login):
    seller, viewer, admin = login("demo.sotuvchi"), login("demo.kuzatuvchi"), login("demo.admin")
    free = next(unit for unit in apartments(client) if unit["availability"] == "available")
    status_url = f"{CRM}/inventory/apartments/{free['id']}/status"

    def set_status(new, expected, headers):
        body = {"availability": new, "expected_availability": expected}
        return client.patch(status_url, json=body, headers=headers)

    lead_url = f"{CRM}/arizalar/{submit(client, free['id']).json()['id']}"

    def move(stage, version):
        body = {"stage": stage, "expected_version": version}
        return client.patch(f"{lead_url}/stage", json=body, headers=seller)

    assert move("contacted", 1).status_code == 200
    assert move("viewing", 2).status_code == 200
    assert move("won", 3).status_code == 409  # not booked yet
    assert set_status("reserved", "available", viewer).status_code == 403
    assert set_status("sold", "available", admin).status_code == 409  # booking comes first
    assert set_status("reserved", "available", seller).status_code == 200
    assert set_status("reserved", "available", seller).status_code == 409  # stale
    assert set_status("sold", "reserved", seller).status_code == 403
    assert submit(client, free["id"], phone="+998909998877").status_code == 409
    assert move("won", 3).status_code == 200
    unit = client.get(f"{PUBLIC}/kvartiralar/{free['id']}").json()
    assert unit["availability"] == "sold"
    assert set_status("available", "sold", seller).status_code == 403
    assert set_status("available", "sold", admin).status_code == 200


def test_new_lead_is_announced_once(client, monkeypatch):
    sent = []
    monkeypatch.setattr(public.notify, "new_lead", lambda *args: sent.append(args))
    submit(client, None)
    submit(client, None)
    assert [args[2] for args in sent] == ["+998901112233"]


def test_visitor_address_header_is_used_only_when_configured(client, monkeypatch):
    def send(number, address):
        body = {"full_name": "Test Xaridor", "phone": f"+99890000{number:04d}", "consent": True}
        headers = {"cf-connecting-ip": address}
        return client.post(f"{PUBLIC}/arizalar", json=body, headers=headers).status_code

    # Not configured: changing the header does not get round the limit.
    assert [send(i, f"10.0.0.{i}") for i in range(11)][-1] == 429
    monkeypatch.setattr(settings(), "client_ip_header", "cf-connecting-ip")
    assert send(50, "10.0.0.50") == 201

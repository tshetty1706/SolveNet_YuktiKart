import asyncio
import logging
import os
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, GEOSPHERE, IndexModel
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import ai_mock  # noqa: E402
import config  # noqa: E402
import seed  # noqa: E402
from auth_service import AuthService  # noqa: E402

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
auth = AuthService(db)
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("phone", ASCENDING)], name="phone_unique", unique=True),
        IndexModel([("homePin", GEOSPHERE)], name="homePin_2dsphere"),
    ],
    "reports": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("location", GEOSPHERE)], name="location_2dsphere"),
        IndexModel([("ticketId", ASCENDING)], name="ticketId"),
        IndexModel([("userId", ASCENDING), ("createdAt", DESCENDING)], name="user_created"),
    ],
    "tickets": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("location", GEOSPHERE)], name="location_2dsphere"),
        IndexModel([("department", ASCENDING), ("ward", ASCENDING), ("status", ASCENDING)], name="scope_status"),
        IndexModel([("createdAt", DESCENDING)], name="created_desc"),
    ],
    "wards": [
        IndexModel([("name", ASCENDING)], name="name", unique=True),
        IndexModel([("geometry", GEOSPHERE)], name="geometry_2dsphere"),
    ],
    "pois": [
        IndexModel([("name", ASCENDING)], name="name", unique=True),
        IndexModel([("location", GEOSPHERE)], name="location_2dsphere"),
    ],
    "workers": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("ward", ASCENDING)], name="ward"),
    ],
    "votes": [
        IndexModel([("ticketId", ASCENDING), ("voterId", ASCENDING), ("phase", ASCENDING)], name="vote_unique", unique=True),
    ],
    "closures": [IndexModel([("ticketId", ASCENDING)], name="ticketId")],
    "notifications": [IndexModel([("userId", ASCENDING), ("createdAt", DESCENDING)], name="user_created")],
    "auth_attempts": [IndexModel([("key", ASCENDING), ("kind", ASCENDING)], name="key_kind", unique=True)],
    "audit_log": [
        IndexModel([("ticketId", ASCENDING), ("ts", DESCENDING)], name="ticket_ts"),
    ],
    "mapping_errors": [
        IndexModel([("originalDepartment", ASCENDING), ("correctDepartment", ASCENDING)], name="dept_pair"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


async def initial_seed() -> None:
    await ensure_indexes()
    if await db.tickets.count_documents({}, limit=1) == 0:
        await seed.seed_all(db)


app = FastAPI(title="SolveNet")
api = APIRouter(prefix="/api")


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[-1].strip() if fwd else (request.client.host if request.client else "unknown")


def public_user(u: dict) -> dict:
    out = {k: v for k, v in u.items() if k not in ("passwordHash", "_id")}
    pin = out.pop("homePin", None)
    if pin:
        out["homePin"] = {"lat": pin["coordinates"][1], "lng": pin["coordinates"][0]}
    return out


async def current_user(request: Request) -> dict:
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        raise HTTPException(401, "Not logged in.")
    payload = auth.decode_token(header[7:])
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(401, "Account no longer exists.")
    return user


def require_role(*roles):
    async def dep(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "You do not have access to this screen.")
        return user
    return dep


def scope_filter(admin: dict) -> dict:
    sc = admin.get("adminScope")
    if sc == "all" or not sc:
        return {}
    return {"department": sc["department"], "ward": sc["ward"]}


def ticket_out(tk: dict) -> dict:
    loc = tk["location"]["coordinates"]
    out = {k: v for k, v in tk.items() if k not in ("_id", "location", "reporterId", "evidenceReports")}
    out["lat"], out["lng"] = loc[1], loc[0]
    out["mock"] = bool(tk.get("aiResult", {}).get("mock", True))
    return out


async def detect_ward(lat: float, lng: float) -> Optional[str]:
    w = await db.wards.find_one(
        {"geometry": {"$geoIntersects": {"$geometry": {"type": "Point", "coordinates": [lng, lat]}}}}, {"_id": 0, "name": 1})
    return w["name"] if w else None


class RegisterBody(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: str
    password: str
    homeLat: float = Field(ge=-90, le=90)
    homeLng: float = Field(ge=-180, le=180)
    consent: bool
    optedInForNearby: bool = True


class LoginBody(BaseModel):
    phone: str
    password: str


@api.get("/health")
async def health():
    await db.command("ping")
    return {"status": "ok", "demoMode": config.DEMO_MODE}


@api.get("/config/public")
async def public_cfg():
    out = {"config": config.public_config(), "demoAccounts": []}
    if config.DEMO_MODE:
        out["demoAccounts"] = [
            {"role": "citizen", "label": "Citizen – Asha Patil (Kalyan East)", "phone": "9100000001", "password": seed.DEMO_CITIZEN_PW},
            {"role": "admin", "label": "Admin – Roads & Kalyan East", "phone": "9200000001", "password": seed.DEMO_ADMIN_PW},
            {"role": "admin", "label": "Admin – Commissioner (all wards)", "phone": "9200000002", "password": seed.DEMO_ADMIN_PW},
            {"role": "worker", "label": "Worker – Rahul M.", "phone": "9300000001", "password": seed.DEMO_WORKER_PW},
        ]
    return out


@api.get("/wards/detect")
async def wards_detect(lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180)):
    name = await detect_ward(lat, lng)
    return {"ward": name, "reason": f"Inside {name} polygon" if name else "Outside jurisdiction / manual selection"}


@api.post("/auth/register")
async def register(body: RegisterBody, request: Request):
    if not body.consent:
        raise HTTPException(422, "Please accept the privacy consent to continue.")
    ward = await detect_ward(body.homeLat, body.homeLng)
    user = await auth.register(client_ip(request), body.name, body.phone, body.password,
                               body.homeLat, body.homeLng, ward, body.optedInForNearby)
    return {"token": auth.make_token(user), "user": public_user(user)}


@api.post("/auth/login")
async def login(body: LoginBody):
    user = await auth.login(body.phone, body.password)
    return {"token": auth.make_token(user), "user": public_user(user)}


@api.get("/me")
async def me(user: dict = Depends(current_user)):
    return public_user(user)


@api.get("/notifications")
async def notifications(user: dict = Depends(current_user)):
    items = await db.notifications.find({"userId": user["id"]}, {"_id": 0}).sort("createdAt", -1).limit(50).to_list(50)
    return {"items": items, "unread": sum(1 for n in items if not n.get("readAt"))}


@api.get("/tickets")
async def list_tickets(admin: dict = Depends(require_role("admin"))):
    docs = await db.tickets.find(scope_filter(admin), {"_id": 0}).sort("createdAt", -1).to_list(500)
    return {"items": [ticket_out(t) for t in docs], "scope": admin.get("adminScope")}


@api.get("/tickets/{ticket_id}")
async def get_ticket(ticket_id: str, admin: dict = Depends(require_role("admin"))):
    tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
    if not tk:
        raise HTTPException(404, "Ticket not found in your scope.")
    return ticket_out(tk)


@api.get("/worker/tasks")
async def worker_tasks(worker: dict = Depends(require_role("worker"))):
    docs = await db.tickets.find(
        {"assignedWorkerId": worker.get("workerId"), "status": {"$in": ["IN_PROGRESS", "PENDING_CLOSURE_APPROVAL"]}},
        {"_id": 0}).to_list(100)
    docs.sort(key=lambda t: t["priority"]["total"], reverse=True)
    return {"items": [ticket_out(t) for t in docs]}


@api.post("/ai/detect")
async def ai_detect(file: Optional[UploadFile] = File(None), user: dict = Depends(current_user)):
    data = await file.read() if file else b"no-image"
    return ai_mock.mock_detect(data)


@api.post("/ai/route")
async def ai_route(file: Optional[UploadFile] = File(None), user: dict = Depends(current_user)):
    data = await file.read() if file else b"no-image"
    return ai_mock.mock_route(data)


@api.get("/ai/model-info")
async def ai_model_info(user: dict = Depends(current_user)):
    return ai_mock.model_info()


@api.post("/demo/reset")
async def demo_reset(admin: dict = Depends(require_role("admin"))):
    if not config.DEMO_MODE:
        raise HTTPException(403, "Demo mode is off.")
    summary = await seed.seed_all(db, actor=admin["id"])
    return {"ok": True, "restored": summary}


app.include_router(api)
app.add_middleware(
    CORSMiddleware, allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"], allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    app.state.init_task = asyncio.create_task(initial_seed())


@app.on_event("shutdown")
async def on_shutdown():
    app.state.init_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.init_task
    client.close()

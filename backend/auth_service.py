"""Replaceable auth service (phone + password, JWT). An OtpProvider can be added later without touching routes."""
import os
import re
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import HTTPException

import config

PHONE_RE = re.compile(r"^[6-9]\d{9}$")


def _now():
    return datetime.now(timezone.utc)


def _aware(dt):
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


class AuthService:
    def __init__(self, db):
        self.db = db
        self.secret = os.environ["JWT_SECRET"]

    @staticmethod
    def hash_password(pw: str) -> str:
        return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

    @staticmethod
    def verify_password(pw: str, hashed: str) -> bool:
        try:
            return bcrypt.checkpw(pw.encode(), hashed.encode())
        except ValueError:
            return False

    def make_token(self, user: dict) -> str:
        payload = {"sub": user["id"], "role": user["role"], "exp": _now() + timedelta(hours=config.JWT_EXPIRE_HOURS)}
        return jwt.encode(payload, self.secret, algorithm="HS256")

    def decode_token(self, token: str) -> dict:
        try:
            return jwt.decode(token, self.secret, algorithms=["HS256"])
        except jwt.PyJWTError:
            raise HTTPException(401, "Invalid or expired session. Please log in again.")

    async def _hit_signup(self, ip: str):
        now = _now()
        rec = await self.db.auth_attempts.find_one({"key": ip, "kind": "signup"})
        if rec and _aware(rec["lastAttemptAt"]) > now - timedelta(hours=1):
            if rec["count"] >= config.SIGNUPS_PER_IP_PER_HOUR:
                raise HTTPException(429, "Too many sign-ups from this network. Please try again in an hour.")
            await self.db.auth_attempts.update_one({"key": ip, "kind": "signup"}, {"$inc": {"count": 1}})
        else:
            await self.db.auth_attempts.update_one(
                {"key": ip, "kind": "signup"},
                {"$set": {"count": 1, "lastAttemptAt": now}}, upsert=True)

    async def register(self, ip: str, name: str, phone: str, password: str, home_lat, home_lng,
                       home_ward, opted_in: bool) -> dict:
        if not PHONE_RE.match(phone):
            raise HTTPException(422, "Enter a valid 10-digit Indian mobile number.")
        if len(password) < config.PASSWORD_MIN_LENGTH:
            raise HTTPException(422, f"Password must be at least {config.PASSWORD_MIN_LENGTH} characters.")
        if not name.strip():
            raise HTTPException(422, "Name is required.")
        await self._hit_signup(ip)
        if await self.db.users.find_one({"phone": phone}):
            raise HTTPException(409, "An account with this phone number already exists.")
        user = {
            "id": str(uuid.uuid4()), "name": name.strip(), "role": "citizen", "phone": phone,
            "passwordHash": self.hash_password(password), "ward": home_ward, "homeWard": home_ward,
            "homePin": {"type": "Point", "coordinates": [home_lng, home_lat]},
            "homeChangedAt": None, "optedInForNearby": opted_in, "phoneVerified": False,
            "createdAt": _now(),
        }
        await self.db.users.insert_one(dict(user))
        return user

    async def login(self, phone: str, password: str) -> dict:
        now = _now()
        rec = await self.db.auth_attempts.find_one({"key": phone, "kind": "login"})
        if rec and rec.get("lockedUntil") and _aware(rec["lockedUntil"]) > now:
            raise HTTPException(429, "Too many failed attempts. Please wait a few minutes and try again.")
        if rec and rec.get("lockedUntil"):
            rec["count"] = 0
        user = await self.db.users.find_one({"phone": phone}, {"_id": 0})
        if not user or not self.verify_password(password, user["passwordHash"]):
            fresh = rec and _aware(rec["lastAttemptAt"]) > now - timedelta(hours=1)
            count = (rec["count"] if fresh else 0) + 1
            upd = {"count": count, "lastAttemptAt": now, "lockedUntil": None}
            if count >= config.LOGIN_FAILS_PER_HOUR:
                upd["lockedUntil"] = now + timedelta(minutes=config.LOGIN_LOCKOUT_MINUTES)
            await self.db.auth_attempts.update_one({"key": phone, "kind": "login"}, {"$set": upd}, upsert=True)
            raise HTTPException(401, "Incorrect phone number or password.")
        await self.db.auth_attempts.update_one(
            {"key": phone, "kind": "login"},
            {"$set": {"count": 0, "lockedUntil": None, "lastAttemptAt": now}}, upsert=True)
        return user

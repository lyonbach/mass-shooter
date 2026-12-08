"""Development-only statistics API. Bind to loopback; do not deploy as production auth."""

import hashlib
import hmac
import json
import os
from contextlib import contextmanager
from pathlib import Path
import secrets
import sqlite3
import time
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, model_validator

DATABASE = Path(os.environ.get("BLACKOUT_STATISTICS_DB", Path(__file__).with_name(".statistics-mock.sqlite3")))
BADGE_RULES = json.loads((Path(__file__).resolve().parent.parent / "server/badge-rules.json").read_text(encoding="utf-8"))
app = FastAPI(title="Blackout statistics LOCAL MOCK")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get(
        "BLACKOUT_MOCK_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080"
    ).split(","),
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Authorization", "Content-Type"],
)
bearer = HTTPBearer()


@contextmanager
def connect():
    connection = sqlite3.connect(DATABASE)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection
    finally:
        connection.close()


with connect() as db:
    db.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL,
            salt TEXT NOT NULL, password_hash TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
            expires REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS runs (
            user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL,
            sequence INTEGER NOT NULL, snapshot TEXT NOT NULL,
            PRIMARY KEY (user_id, id)
        );
        CREATE TABLE IF NOT EXISTS badges (
            user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL,
            earned_at INTEGER NOT NULL, run_id TEXT NOT NULL, rule_version INTEGER NOT NULL,
            PRIMARY KEY (user_id, id)
        );
        CREATE TABLE IF NOT EXISTS run_permits (
            user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL,
            created_at INTEGER NOT NULL, PRIMARY KEY (user_id, id)
        );
        CREATE TABLE IF NOT EXISTS run_starts (
            user_id TEXT NOT NULL REFERENCES users(id), hour INTEGER NOT NULL,
            count INTEGER NOT NULL, PRIMARY KEY (user_id, hour)
        );
        CREATE TABLE IF NOT EXISTS leaderboard (
            user_id TEXT PRIMARY KEY REFERENCES users(id), score INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY);
    """)
    if not db.execute("SELECT 1 FROM migrations WHERE name = 'leaderboard'").fetchone():
        for user_id, snapshot in db.execute("SELECT user_id, snapshot FROM runs").fetchall():
            run = json.loads(snapshot)
            score = run.get("clearedWaveScore")
            if score is None and run.get("finished"):
                score = run["score"]
            if score is not None and (score or "clearedWaveScore" not in run):
                db.execute(
                    """INSERT INTO leaderboard VALUES (?, ?) ON CONFLICT(user_id)
                       DO UPDATE SET score = MAX(score, excluded.score)""", (user_id, score)
                )
        db.execute("INSERT INTO migrations VALUES ('leaderboard')")


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_-]+$")
    password: str = Field(min_length=10, max_length=128)


Count = Annotated[int, Field(strict=True, ge=0, le=1_000_000_000)]
Amount = Annotated[float, Field(ge=0, le=1_000_000_000, allow_inf_nan=False)]
Enemy = Literal["tank", "drone", "artillery", "kamikaze", "aa", "rocketSemi", "rocketCarrier", "rocketCarrierHeavy", "warpig", "frmFighter", "boss", "commander", "otrera", "a10", "f16"]
LEGACY_JET_TYPES = {"a10": "warpig", "f16": "frmFighter"}


class Run(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    sequence: Count
    difficulty: Literal["easy", "normal", "hard"]
    finished: bool
    deaths: Annotated[int, Field(strict=True, ge=0, le=1)]
    flightTime: Amount
    score: Count
    clearedWaveScore: Count | None = None
    highestWave: Count
    kills: dict[Enemy, Count]
    lowestHealthPercent: Annotated[float, Field(ge=0, le=100, allow_inf_nan=False)]
    barrelsDestroyed: Count
    cratesDestroyed: Count
    powerupsCollected: Count
    cannonShots: Count
    cannonHits: Count = 0
    rocketsFired: Count
    missilesAvoided: Count = 0
    damageTaken: Amount
    completedWaves: Count
    damageFreeWaves: Count
    lowHealthWaves: Count
    cannonOnlyWaves: Count
    rocketOnlyWaves: Count
    bestCannonStreak: Count
    bestRocketStreak: Count
    mostKillsWithOneShot: Count = 0

    @model_validator(mode="after")
    def consistent(self):
        kills = {}
        for enemy, count in self.kills.items():
            enemy = LEGACY_JET_TYPES.get(enemy, enemy)
            kills[enemy] = kills.get(enemy, 0) + count
        if any(count > 1_000_000_000 for count in kills.values()):
            raise ValueError("Kills by enemy type cannot exceed 1000000000")
        self.kills = kills
        if self.deaths and not self.finished:
            raise ValueError("A death must end the run")
        if "clearedWaveScore" in self.model_fields_set and (
            self.clearedWaveScore is None or self.clearedWaveScore > self.score
            or (self.clearedWaveScore and not self.completedWaves)
        ):
            raise ValueError("Invalid cleared wave score")
        if self.cannonHits > self.cannonShots:
            raise ValueError("Cannon hits cannot exceed cannon shots")
        if self.mostKillsWithOneShot > sum(self.kills.values()):
            raise ValueError("Single-shot kills cannot exceed total kills")
        for count in [
            self.damageFreeWaves, self.lowHealthWaves, self.cannonOnlyWaves,
            self.rocketOnlyWaves, self.bestCannonStreak, self.bestRocketStreak,
        ]:
            if count > self.completedWaves:
                raise ValueError("Wave statistics cannot exceed completed waves")
        return self


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600_000).hex()


def session(user_id, username):
    token = secrets.token_urlsafe(32)
    with connect() as db:
        db.execute("DELETE FROM sessions WHERE expires <= ?", (time.time(),))
        db.execute(
            "INSERT INTO sessions VALUES (?, ?, ?)",
            (hashlib.sha256(token.encode()).hexdigest(), user_id, time.time() + 86400),
        )
    return {"token": token, "user": {"id": user_id, "username": username}}


def current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    with connect() as db:
        row = db.execute(
            "SELECT user_id FROM sessions WHERE token_hash = ? AND expires > ?",
            (hashlib.sha256(credentials.credentials.encode()).hexdigest(), time.time()),
        ).fetchone()
    if not row:
        raise HTTPException(401, "Sign in again")
    return row[0]


@app.get("/health")
def health():
    return {"status": "ok", "developmentOnly": True}


@app.post("/auth/register")
def register(credentials: Credentials):
    username = credentials.username.lower()
    user_id, salt = str(uuid4()), secrets.token_hex(16)
    digest = password_hash(credentials.password, salt)
    try:
        with connect() as db:
            db.execute("INSERT INTO users VALUES (?, ?, ?, ?)", (user_id, username, salt, digest))
    except sqlite3.IntegrityError as error:
        raise HTTPException(409, "Username unavailable") from error
    return session(user_id, username)


@app.post("/auth/login")
def login(credentials: Credentials):
    username = credentials.username.lower()
    with connect() as db:
        row = db.execute(
            "SELECT id, salt, password_hash FROM users WHERE username = ?", (username,)
        ).fetchone()
    digest = password_hash(credentials.password, row[1] if row else "0" * 32)
    if not row or not hmac.compare_digest(digest, row[2]):
        raise HTTPException(401, "Invalid credentials")
    return session(row[0], username)


@app.get("/statistics")
def statistics(user_id: str = Depends(current_user)):
    with connect() as db:
        rows = db.execute("SELECT snapshot FROM runs WHERE user_id = ?", (user_id,)).fetchall()
        badges = get_badges(db, user_id)
    return {"runs": [Run.model_validate_json(row[0]).model_dump(mode="json", exclude_none=True) for row in rows], "badges": badges}


def get_badges(db, user_id):
    return [
        {"id": badge_id, "earnedAt": earned_at}
        for badge_id, earned_at in db.execute(
            "SELECT id, earned_at FROM badges WHERE user_id = ? ORDER BY id", (user_id,)
        )
    ]


def award_badges(db, user_id, run):
    for rule in BADGE_RULES:
        if getattr(run, rule["metric"]) >= rule["threshold"]:
            db.execute(
                """INSERT INTO badges VALUES (?, ?, ?, ?, 1)
                   ON CONFLICT(user_id, id) DO NOTHING""",
                (user_id, rule["id"], int(time.time()), str(run.id)),
            )


@app.get("/scores")
def scores(limit: Annotated[int, Query(ge=1, le=100)] = 10):
    with connect() as db:
        rows = db.execute(
            """SELECT users.id, users.username, leaderboard.score
               FROM leaderboard JOIN users ON users.id = leaderboard.user_id"""
        ).fetchall()
        ranked = sorted(rows, key=lambda row: (-row[2], row[1].casefold(), row[0]))
        return {"scores": [
            {"name": username, "score": score, "badges": get_badges(db, user_id)}
            for user_id, username, score in ranked[:limit]
        ]}


@app.get("/auth/me")
def me(user_id: str = Depends(current_user)):
    with connect() as db:
        username = db.execute("SELECT username FROM users WHERE id = ?", (user_id,)).fetchone()[0]
    return {"user": {"id": user_id, "username": username}}


@app.post("/auth/logout")
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    user_id: str = Depends(current_user),
):
    with connect() as db:
        db.execute(
            "DELETE FROM sessions WHERE user_id = ? AND token_hash = ?",
            (user_id, hashlib.sha256(credentials.credentials.encode()).hexdigest()),
        )
    return {"signedOut": True}


@app.post("/statistics/runs")
def start_run(user_id: str = Depends(current_user)):
    now = int(time.time())
    run_id = str(uuid4())
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM run_starts WHERE hour < ?", (now // 3600,))
        row = db.execute(
            "SELECT count FROM run_starts WHERE user_id = ? AND hour = ?",
            (user_id, now // 3600),
        ).fetchone()
        if row and row[0] >= 60:
            raise HTTPException(429, "Too many run starts; try again later")
        db.execute(
            """INSERT INTO run_starts VALUES (?, ?, 1) ON CONFLICT(user_id, hour)
               DO UPDATE SET count = count + 1""", (user_id, now // 3600)
        )
        db.execute("INSERT INTO run_permits VALUES (?, ?, ?)", (user_id, run_id, now))
    return {"id": run_id}


def plausible_ranked_run(run, created_at):
    waves = run.completedWaves
    highest = run.highestWave
    kills = sum(run.kills.values())
    return (
        run.clearedWaveScore is not None
        and waves <= highest <= waves + 1
        and run.flightTime <= max(0, time.time() - created_at) + 5
        and 2 * waves <= run.flightTime + 5
        and kills <= 20 * highest + 3 * highest * (highest + 1)
        and run.score <= 100_000 * kills + 151 * waves * (waves + 1) // 2
    )


@app.put("/statistics/runs/{run_id}")
def save_run(run_id: UUID, run: Run, user_id: str = Depends(current_user)):
    if run_id != run.id:
        raise HTTPException(422, "Run ID mismatch")
    snapshot = json.dumps(run.model_dump(mode="json", exclude_none=True), sort_keys=True)
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        permit = db.execute(
            "SELECT created_at FROM run_permits WHERE user_id = ? AND id = ?",
            (user_id, str(run_id)),
        ).fetchone()
        if permit and not plausible_ranked_run(run, permit[0]):
            raise HTTPException(422, "Implausible ranked run statistics")
        previous = db.execute(
            "SELECT sequence, snapshot FROM runs WHERE user_id = ? AND id = ?",
            (user_id, str(run_id)),
        ).fetchone()
        if previous:
            previous_run = Run.model_validate_json(previous[1])
            previous_snapshot = json.dumps(previous_run.model_dump(mode="json", exclude_none=True), sort_keys=True)
            if previous[0] == run.sequence and previous_snapshot != snapshot:
                raise HTTPException(409, "Conflicting snapshot sequence")
            if previous[0] >= run.sequence:
                award_badges(db, user_id, previous_run)
                return {"saved": True, "sequence": previous[0]}
            if previous_run.finished:
                raise HTTPException(409, "Run already finished")
        db.execute(
            """INSERT INTO runs VALUES (?, ?, ?, ?)
               ON CONFLICT(user_id, id) DO UPDATE
               SET sequence = excluded.sequence, snapshot = excluded.snapshot""",
            (user_id, str(run_id), run.sequence, snapshot),
        )
        award_badges(db, user_id, run)
        if permit and run.clearedWaveScore:
            db.execute(
                """INSERT INTO leaderboard VALUES (?, ?) ON CONFLICT(user_id)
                   DO UPDATE SET score = MAX(score, excluded.score)""",
                (user_id, run.clearedWaveScore),
            )
    return {"saved": True, "sequence": run.sequence}

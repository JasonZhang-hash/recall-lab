"""Recall Lab server edition: unchanged static UI with versioned SQLite state."""

from __future__ import annotations

import base64
import json
import os
import sqlite3
from hmac import compare_digest
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.environ.get("RECALL_LAB_DB", DATA_DIR / "recall-lab.sqlite3"))
MAX_BODY_BYTES = 8 * 1024 * 1024
PROFILE = "default"
EXTERNAL_PASSWORD = os.environ.get("RECALL_LAB_PASSWORD", "")

EMPTY_STATE: dict[str, Any] = {
    "total": 0,
    "correct": 0,
    "chapters": {},
    "cards": {},
    "activeSession": None,
}


class StateEnvelope(BaseModel):
    state: dict[str, Any]


def utc_now() -> str:
    return datetime.now(UTC).isoformat()


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 10000")
    return connection


def init_database() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect() as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute("PRAGMA synchronous = NORMAL")
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS learning_state (
                profile TEXT PRIMARY KEY,
                state_json TEXT NOT NULL,
                version INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            )
            """
        )


def nonnegative_int(value: Any, name: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise HTTPException(422, f"{name} must be a non-negative integer")
    return value


def validate_state(state: dict[str, Any]) -> None:
    expected = {"total", "correct", "chapters", "cards", "activeSession"}
    if set(state) != expected:
        raise HTTPException(422, "State has missing or unexpected top-level fields")

    total = nonnegative_int(state["total"], "total")
    correct = nonnegative_int(state["correct"], "correct")
    if correct > total:
        raise HTTPException(422, "correct cannot exceed total")

    chapters = state["chapters"]
    cards = state["cards"]
    if not isinstance(chapters, dict) or len(chapters) > 1000:
        raise HTTPException(422, "chapters must be an object with at most 1000 entries")
    if not isinstance(cards, dict) or len(cards) > 5000:
        raise HTTPException(422, "cards must be an object with at most 5000 entries")

    for chapter_id, chapter in chapters.items():
        if not isinstance(chapter_id, str) or len(chapter_id) > 80 or not isinstance(chapter, dict):
            raise HTTPException(422, "Invalid chapter state")
        attempts = nonnegative_int(chapter.get("attempts"), "chapter.attempts")
        chapter_correct = nonnegative_int(chapter.get("correct"), "chapter.correct")
        wrong = nonnegative_int(chapter.get("wrong"), "chapter.wrong")
        if chapter_correct + wrong > attempts:
            raise HTTPException(422, "Chapter correct + wrong cannot exceed attempts")

    for card_id, card in cards.items():
        if not isinstance(card_id, str) or len(card_id) > 100 or not isinstance(card, dict):
            raise HTTPException(422, "Invalid card state")
        attempts = nonnegative_int(card.get("attempts"), "card.attempts")
        card_correct = nonnegative_int(card.get("correct"), "card.correct")
        wrong = nonnegative_int(card.get("wrong"), "card.wrong")
        nonnegative_int(card.get("lapses", 0), "card.lapses")
        nonnegative_int(card.get("repetitions", 0), "card.repetitions")
        if card_correct + wrong > attempts:
            raise HTTPException(422, "Card correct + wrong cannot exceed attempts")
        for numeric in ("difficulty", "stability", "retrievability", "lastReview", "dueAt"):
            value = card.get(numeric, 0)
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise HTTPException(422, f"card.{numeric} must be numeric")

    if state["activeSession"] is not None and not isinstance(state["activeSession"], dict):
        raise HTTPException(422, "activeSession must be an object or null")

    encoded = json.dumps(state, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(encoded) > MAX_BODY_BYTES:
        raise HTTPException(413, "State payload is too large")


def read_state() -> tuple[dict[str, Any], int, str | None]:
    with connect() as connection:
        row = connection.execute(
            "SELECT state_json, version, updated_at FROM learning_state WHERE profile = ?",
            (PROFILE,),
        ).fetchone()
    if row is None:
        return json.loads(json.dumps(EMPTY_STATE)), 0, None
    return json.loads(row["state_json"]), int(row["version"]), row["updated_at"]


def parse_etag(value: str | None) -> int:
    if value is None:
        raise HTTPException(428, "If-Match is required")
    candidate = value.strip()
    if len(candidate) < 3 or not (candidate.startswith('"') and candidate.endswith('"')):
        raise HTTPException(400, "If-Match must contain the current strong ETag")
    try:
        return int(candidate[1:-1])
    except ValueError as exc:
        raise HTTPException(400, "Invalid If-Match ETag") from exc


def write_state(state: dict[str, Any], expected_version: int) -> tuple[int, str]:
    validate_state(state)
    state_json = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
    updated_at = utc_now()

    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        row = connection.execute(
            "SELECT version FROM learning_state WHERE profile = ?",
            (PROFILE,),
        ).fetchone()
        current_version = int(row["version"]) if row else 0
        if current_version != expected_version:
            connection.rollback()
            raise HTTPException(412, "State changed on another client; reload before saving")

        next_version = current_version + 1
        connection.execute(
            """
            INSERT INTO learning_state (profile, state_json, version, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(profile) DO UPDATE SET
                state_json = excluded.state_json,
                version = excluded.version,
                updated_at = excluded.updated_at
            """,
            (PROFILE, state_json, next_version, updated_at),
        )
        connection.commit()
    return next_version, updated_at


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_database()
    yield


app = FastAPI(
    title="Recall Lab Server",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url=None,
    lifespan=lifespan,
)


@app.middleware("http")
async def security_and_size_headers(request: Request, call_next):
    if EXTERNAL_PASSWORD and request.url.path != "/api/health":
        authorization = request.headers.get("authorization", "")
        expected = "Basic " + base64.b64encode(f"recall:{EXTERNAL_PASSWORD}".encode()).decode()
        if not compare_digest(authorization, expected):
            return JSONResponse(
                {"detail": "Authentication required"},
                status_code=401,
                headers={"WWW-Authenticate": 'Basic realm="Recall Lab"'},
            )
    if request.url.path == "/api/state" and request.method == "PUT":
        media_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
        if media_type != "application/json":
            return JSONResponse({"detail": "Content-Type must be application/json"}, status_code=415)
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_BODY_BYTES:
                return JSONResponse({"detail": "Request body is too large"}, status_code=413)
        except ValueError:
            return JSONResponse({"detail": "Invalid Content-Length"}, status_code=400)

    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
        "font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'"
    )
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/health")
def health() -> dict[str, str]:
    with connect() as connection:
        connection.execute("SELECT 1").fetchone()
    return {"status": "ok", "storage": "sqlite"}


@app.get("/api/state")
def get_state(response: Response) -> dict[str, Any]:
    state, version, updated_at = read_state()
    response.headers["ETag"] = f'"{version}"'
    return {"state": state, "version": version, "updatedAt": updated_at}


@app.put("/api/state")
def put_state(
    payload: StateEnvelope,
    response: Response,
    request: Request,
    if_match: str | None = Header(default=None),
) -> dict[str, Any]:
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
        raise HTTPException(415, "Content-Type must be application/json")
    expected_version = parse_etag(if_match)
    version, updated_at = write_state(payload.state, expected_version)
    response.headers["ETag"] = f'"{version}"'
    return {"version": version, "updatedAt": updated_at}


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

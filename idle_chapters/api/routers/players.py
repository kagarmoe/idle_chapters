from __future__ import annotations

from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends
from pymongo.database import Database

from idle_chapters.api.deps import get_db
from idle_chapters.api.models import (
    PlayerCreateRequest,
    PlayerResponse,
    PlayerState,
    PlayerUpdateRequest,
)
from idle_chapters.api.routers.error_helpers import (
    PLAYER_NOT_FOUND_RESPONSES,
    raise_player_not_found,
)

router = APIRouter(prefix="/v1/players", tags=["players"])


def _build_player_response(player_id: str, record: dict) -> PlayerResponse:
    return PlayerResponse(
        player_id=player_id,
        player_info=record.get("player_info"),
        state=record.get("state"),
    )


@router.post(
    "",
    response_model=PlayerResponse,
    description="""Create a new player profile.

**curl:**
```bash
curl -X POST http://localhost:8000/v1/players \\
  -H "Content-Type: application/json" \\
  -d '{"display_name": "Wanderer", "pronouns_key": "they/them"}'
```
""",
)
def create_player(
    request: PlayerCreateRequest, db: Annotated[Database, Depends(get_db)]
) -> PlayerResponse:
    player_id = uuid4().hex
    player_info = {
        "display_name": request.display_name,
        "pronouns": request.pronouns_key or "unspecified",
    }
    state = PlayerState().model_dump()
    db["players"].insert_one(
        {"_id": player_id, "player_info": player_info, "state": state}
    )
    return _build_player_response(
        player_id, {"player_info": player_info, "state": state}
    )


@router.get(
    "/{player_id}", response_model=PlayerResponse, responses=PLAYER_NOT_FOUND_RESPONSES
)
def get_player(
    player_id: str, db: Annotated[Database, Depends(get_db)]
) -> PlayerResponse:
    record = db["players"].find_one({"_id": player_id})
    if record is None:
        raise_player_not_found(player_id)
    return _build_player_response(player_id, record)


@router.patch(
    "/{player_id}", response_model=PlayerResponse, responses=PLAYER_NOT_FOUND_RESPONSES
)
def update_player(
    player_id: str,
    request: PlayerUpdateRequest,
    db: Annotated[Database, Depends(get_db)],
) -> PlayerResponse:
    record = db["players"].find_one({"_id": player_id})
    if record is None:
        raise_player_not_found(player_id)
    player_info = dict(record.get("player_info") or {})
    if request.display_name is not None:
        player_info["display_name"] = request.display_name
    if request.pronouns_key is not None:
        player_info["pronouns"] = request.pronouns_key
    db["players"].update_one({"_id": player_id}, {"$set": {"player_info": player_info}})
    record["player_info"] = player_info
    return _build_player_response(player_id, record)

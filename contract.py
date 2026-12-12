from typing import Literal

from pydantic import BaseModel, ConfigDict


class Probe(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    fixture: Literal["synthetic-ping"]


class Reply(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    signal: Literal["pong"]

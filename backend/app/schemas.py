"""Request bodies. Responses are plain dicts built in the route and domain modules."""

from datetime import date, datetime
from typing import Any, ClassVar, Literal

from pydantic import BaseModel, Field, model_validator

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
ActivityKind = Literal["note", "call", "email"]


class _PatchBody(BaseModel):
    """A partial update. Fields that cannot be cleared are listed in NON_NULL."""

    NON_NULL: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="before")
    @classmethod
    def _reject_clearing_required(cls, data: Any) -> Any:
        if isinstance(data, dict):
            cleared = [key for key in cls.NON_NULL if key in data and data[key] is None]
            if cleared:
                raise ValueError(f"{', '.join(sorted(cleared))} cannot be empty")
        return data


class OrganizationIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class OrganizationPatch(_PatchBody):
    NON_NULL = frozenset({"name"})
    name: str | None = Field(default=None, min_length=1, max_length=200)
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class ContactIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: ContactStatus = "lead"


class ContactPatch(_PatchBody):
    NON_NULL = frozenset({"name", "status"})
    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: ContactStatus | None = None


class DealIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage = "New"
    value_cents: int = Field(ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    expected_close_date: date | None = None


class DealPatch(_PatchBody):
    NON_NULL = frozenset({"name", "stage", "value_cents", "probability"})
    name: str | None = Field(default=None, min_length=1, max_length=200)
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    expected_close_date: date | None = None


class MoveIn(BaseModel):
    stage: Stage
    position: int | None = Field(default=None, ge=0)


class ActivityIn(BaseModel):
    kind: ActivityKind = "note"
    contact_id: int | None = None
    deal_id: int | None = None
    description: str = ""
    occurred_at: datetime | None = None
    follow_up_date: date | None = None

    @model_validator(mode="after")
    def _one_target(self) -> "ActivityIn":
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Link the activity to one contact or one deal.")
        return self


class ActivityPatch(_PatchBody):
    NON_NULL = frozenset({"kind", "description", "occurred_at", "is_done"})
    kind: ActivityKind | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    is_done: bool | None = None

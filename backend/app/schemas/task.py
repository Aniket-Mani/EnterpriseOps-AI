from datetime import datetime
import uuid
import json
import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.models.task import TaskStatus


class TaskCreate(BaseModel):
    objective: str = Field(min_length=10, max_length=2000)
    priority: str = Field(default="normal", pattern="^(low|normal|high|critical)$")
    input_context: dict = Field(default_factory=dict)

    @field_validator("objective")
    @classmethod
    def validate_objective(cls, objective):
        objective = objective.strip()
        if len(objective) < 10:
            raise ValueError("Objective must contain at least 10 non-whitespace characters.")
        if any(ord(character) < 32 and character not in "\\t\\n\\r" for character in objective):
            raise ValueError("Objective cannot contain control characters.")
        return objective

    @field_validator("input_context")
    @classmethod
    def validate_input_context(cls, context):
        if len(context) > 32:
            raise ValueError("Input context supports at most 32 top-level fields.")
        if len(json.dumps(context, default=str)) > 16_000:
            raise ValueError("Input context exceeds the 16 KB limit.")

        order_number = context.get("order_number")
        if order_number is not None:
            if not isinstance(order_number, str) or not re.fullmatch(r"(?:ORD|UCI(?:09|10)?)-[A-Z0-9]+", order_number.strip(), re.I):
                raise ValueError("order_number must be an ORD- or UCI- invoice reference.")

        items = context.get("required_items", [])
        if not isinstance(items, list) or len(items) > 100:
            raise ValueError("required_items must be a list of at most 100 SKUs.")
        for item in items:
            if not isinstance(item, dict):
                raise ValueError("Each required item must include a SKU and quantity.")
            sku, quantity = item.get("sku"), item.get("quantity")
            if not isinstance(sku, str) or not sku.strip() or len(sku) > 50:
                raise ValueError("Each required item must have a SKU of 1–50 characters.")
            if isinstance(quantity, bool) or not isinstance(quantity, int) or not 1 <= quantity <= 1_000_000:
                raise ValueError("Each required item quantity must be an integer from 1 to 1,000,000.")
        return context


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    task_key: str
    objective: str
    status: TaskStatus
    priority: str
    input_context: dict
    final_report: dict | None
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None

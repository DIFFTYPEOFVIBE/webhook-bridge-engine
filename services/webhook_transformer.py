from datetime import date, datetime, timezone
from decimal import Decimal
import hashlib
import json
from typing import Any
import uuid

# Sentinel object to differentiate between an absent key and a key with value None
_MISSING = object()


def _json_serial_fallback(obj: Any) -> Any:
    """Safe fallback for non-primitive types in json.dumps."""
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, uuid.UUID):
        return str(obj)
    if isinstance(obj, Decimal):
        return float(obj)
    if hasattr(obj, "__dict__"):
        return obj.__dict__
    return str(obj)


def extract_by_path(payload: Any, dotted_path: str, default: Any = _MISSING) -> Any:
    """Safely read nested dicts and list items via dot notation.

    Examples:
        extract_by_path(payload, "user.profile.name")
        extract_by_path(payload, "orders.0.items.1.price")
    """
    current: Any = payload
    for part in dotted_path.split("."):
        if isinstance(current, dict):
            if part not in current:
                return default
            current = current[part]
        elif isinstance(current, (list, tuple)):
            if not part.isdigit():
                return default
            idx = int(part)
            if idx < 0 or idx >= len(current):
                return default
            current = current[idx]
        else:
            return default
    return current


def set_by_path(target_dict: dict[str, Any], dotted_path: str, value: Any) -> None:
    """Sets a nested key in a dictionary using dot notation, creating sub-dicts as needed.

    Example:
        set_by_path(out, "billing.address.city", "San Francisco")
        # Result: {"billing": {"address": {"city": "San Francisco"}}}
    """
    parts = dotted_path.split(".")
    current = target_dict
    for part in parts[:-1]:
        if part not in current or not isinstance(current[part], dict):
            current[part] = {}
        current = current[part]
    current[parts[-1]] = value


def build_idempotency_key(
    ingest_token: str,
    payload: dict[str, Any],
    header_idempotency_key: str | None = None,
) -> str:
    """Derive a deterministic idempotency key across provider retries.

    Priority:
    1. Explicit header key (e.g., Idempotency-Key, X-Webhook-ID, X-GitHub-Delivery)
    2. Common top-level or nested event/message ID fields
    3. Canonical SHA-256 hash of the normalized payload body
    """
    if header_idempotency_key and header_idempotency_key.strip():
        raw_key = f"{ingest_token}:header:{header_idempotency_key.strip()}"
        return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

    common_id_paths = (
        "id",
        "event_id",
        "eventId",
        "msg_id",
        "webhook_id",
        "data.id",
        "data.event.id",
        "data.object.id",
    )

    for candidate_path in common_id_paths:
        val = extract_by_path(payload, candidate_path)
        if val is not _MISSING and val is not None and str(val).strip():
            raw_key = f"{ingest_token}:{candidate_path}:{str(val).strip()}"
            return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

    canonical = json.dumps(
        payload,
        sort_keys=True,
        separators=(",", ":"),
        default=_json_serial_fallback,
    )
    return hashlib.sha256(f"{ingest_token}:body:{canonical}".encode("utf-8")).hexdigest()


def apply_cast(value: Any, cast_type: str | None) -> Any:
    """Cast extracted value to a target primitive type."""
    if value is None or cast_type is None:
        return value
    try:
        match cast_type:
            case "str" | "string":
                return str(value)
            case "int" | "integer":
                return int(value)
            case "float":
                return float(value)
            case "bool" | "boolean":
                if isinstance(value, str):
                    return value.lower() in ("true", "1", "yes", "t")
                return bool(value)
            case "iso_timestamp":
                if isinstance(value, (int, float)):
                    return datetime.fromtimestamp(value, timezone.utc).isoformat()
                return str(value)
            case _:
                return value
    except (ValueError, TypeError):
        return value


def transform_payload(
    raw_payload: dict[str, Any],
    recipe_mappings: dict[str, Any] | None = None,
    endpoint_transform: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Transform inbound webhook JSON into the target schema."""
    effective_mappings: dict[str, Any] = {}

    if recipe_mappings and isinstance(recipe_mappings.get("fields"), dict):
        effective_mappings.update(recipe_mappings["fields"])
    if endpoint_transform and isinstance(endpoint_transform.get("fields"), dict):
        effective_mappings.update(endpoint_transform["fields"])

    if not effective_mappings:
        return raw_payload

    transformed: dict[str, Any] = {}

    for target_path, rule in effective_mappings.items():
        if isinstance(rule, str):
            source_path = rule
            default_val = _MISSING
            cast_type = None
        elif isinstance(rule, dict):
            source_path = rule.get("source", "")
            default_val = rule.get("default", _MISSING)
            cast_type = rule.get("cast")
        else:
            continue

        value = extract_by_path(raw_payload, source_path, default=default_val)

        if value is not _MISSING:
            value = apply_cast(value, cast_type)
            set_by_path(transformed, target_path, value)

    static_fields = (endpoint_transform or {}).get("static_fields")
    if isinstance(static_fields, dict):
        for static_key, static_val in static_fields.items():
            set_by_path(transformed, static_key, static_val)

    return transformed

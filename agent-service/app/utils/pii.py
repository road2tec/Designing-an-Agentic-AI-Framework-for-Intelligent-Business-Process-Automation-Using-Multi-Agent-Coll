import re
from typing import Any

_EMAIL_RE = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")
_PHONE_RE = re.compile(
    r"(?<![A-Za-z0-9-])(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}\b"
)
_PIN_ADDRESS_RE = re.compile(
    r"\b\d{1,4}[A-Za-z]?(?:,\s*|\s+)[A-Za-z0-9\s,.-]{4,40}\b(?:Pin|PIN|Pincode)?\s*\d{6}\b"
)


def mask_pii(text: str) -> str:
    """Mask emails, phone numbers, and street/PIN addresses before LLM calls or audit logs."""
    if not text:
        return text
    masked = _EMAIL_RE.sub("[MASKED_EMAIL]", text)
    masked = _PIN_ADDRESS_RE.sub("[MASKED_ADDRESS]", masked)
    masked = _PHONE_RE.sub("[MASKED_PHONE]", masked)
    return masked


def mask_data_pii(value: Any) -> Any:
    """Recursively mask PII in nested dicts/lists."""
    if isinstance(value, str):
        return mask_pii(value)
    if isinstance(value, list):
        return [mask_data_pii(item) for item in value]
    if isinstance(value, dict):
        return {k: mask_data_pii(v) for k, v in value.items()}
    return value

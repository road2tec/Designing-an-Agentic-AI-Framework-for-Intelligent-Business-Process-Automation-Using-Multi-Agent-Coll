import asyncio
import json
import re
from abc import ABC, abstractmethod
from typing import Any

import httpx


class LLMProviderError(Exception):
    pass


class LLMTimeoutError(LLMProviderError):
    pass


class LLMProvider(ABC):
    @abstractmethod
    async def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        timeout_s: float = 12.0,
    ) -> dict[str, Any]:
        """Return a structured JSON dict from the LLM."""

    @abstractmethod
    async def embed(self, text: str, timeout_s: float = 8.0) -> list[float]:
        """Return an embedding vector for text."""


async def call_with_retries(
    fn: Any,
    *,
    max_retries: int = 2,
    base_delay_s: float = 0.25,
) -> Any:
    """Retry a failed LLM call at most `max_retries` times with exponential backoff."""
    last_err: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            return await fn()
        except Exception as exc:
            last_err = exc
            if attempt < max_retries:
                await asyncio.sleep(base_delay_s * (2**attempt))
    assert last_err is not None
    raise last_err


def _deterministic_embedding(text: str, dims: int = 32) -> list[float]:
    """Lightweight deterministic bag-of-keywords embedding for demo/offline routing."""
    buckets = [0.0] * dims
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    for tok in tokens:
        idx = sum(ord(ch) for ch in tok) % dims
        buckets[idx] += 1.0
    norm = sum(v * v for v in buckets) ** 0.5
    if norm == 0:
        return buckets
    return [v / norm for v in buckets]


class DemoLLMProvider(LLMProvider):
    """Rule-based demo provider requiring no external API key."""

    async def embed(self, text: str, timeout_s: float = 8.0) -> list[float]:
        return _deterministic_embedding(text)

    async def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        timeout_s: float = 12.0,
    ) -> dict[str, Any]:
        lower = user_prompt.lower()

        # Classification mode
        if "classify the retail request" in system_prompt.lower():
            if any(k in lower for k in ["system check", "test action", "health check", "store summary"]):
                return {"agent_id": "system_check", "reason": "System check or test action requested"}
            if any(k in lower for k in ["reorder", "supplier", "purchase order", "forecast", "procurement"]):
                return {"agent_id": "procurement", "reason": "Procurement or inventory forecasting intent"}
            if any(k in lower for k in ["shipment", "courier", "track", "fulfil", "fulfill", "deliver"]):
                return {"agent_id": "fulfilment", "reason": "Fulfilment or shipment tracking intent"}
            if any(k in lower for k in ["refund", "return", "policy", "customer"]):
                return {"agent_id": "customer", "reason": "Customer service or return intent"}
            if any(k in lower for k in ["sales", "anomaly", "expense", "revenue", "insight", "loss"]):
                return {"agent_id": "insight", "reason": "Business decision intelligence intent"}
            return {"agent_id": "system_check", "reason": "Defaulted to system check in demo mode"}

        # ReAct agent step mode
        sku_match = re.search(r"\b([A-Z]{2,5}-\d{3})\b", user_prompt.upper())
        sku = sku_match.group(1) if sku_match else "GRN-001"
        is_procurement = "you are procurement" in system_prompt.lower()

        is_customer = "you are customer" in system_prompt.lower()
        if is_customer:
            ord_match = re.search(r"\b(ORD-\d{4}-\d{4})\b", user_prompt.upper())
            order_ref = ord_match.group(1) if ord_match else "ORD-2026-0001"
            obs_lines = [
                line[len("tool_result:"):].strip()
                for line in user_prompt.splitlines()
                if line.startswith("tool_result:")
            ]
            if not obs_lines:
                if "return" in lower or "refund" in lower:
                    if "policy" in lower:
                        return {
                            "action": "tool",
                            "tool_name": "search_knowledge",
                            "tool_args": {"query": "return refund policy"},
                            "summary": "Searching store return and refund policy.",
                        }
                    return {
                        "action": "tool",
                        "tool_name": "check_return_eligibility",
                        "tool_args": {"order_id_or_number": order_ref},
                        "summary": f"Checking return eligibility for {order_ref}.",
                    }
                if "order" in lower or "status" in lower or "track" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "get_order_status",
                        "tool_args": {"order_id_or_number": order_ref},
                        "summary": f"Checking order status for {order_ref}.",
                    }
                if "recommend" in lower or "suggest" in lower or "buy" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "recommend_products",
                        "tool_args": {"query": ""},
                        "summary": "Finding top store products.",
                    }
                return {
                    "action": "tool",
                    "tool_name": "search_knowledge",
                    "tool_args": {"query": user_prompt[:120]},
                    "summary": "Searching store FAQ and policy knowledge.",
                }

            if len(obs_lines) == 1 and ("return" in lower or "refund" in lower) and "policy" not in lower:
                return {
                    "action": "tool",
                    "tool_name": "initiate_refund",
                    "tool_args": {"order_id_or_number": order_ref, "reason": "Customer requested return"},
                    "summary": f"Evaluating refund policy for {order_ref}.",
                }

            return {
                "action": "final",
                "summary": "Customer request answered from store data.",
                "final_message": obs_lines[-1][:240],
            }

        is_insight = "you are insight" in system_prompt.lower()
        if is_insight:
            obs_lines = [
                line[len("tool_result:"):].strip()
                for line in user_prompt.splitlines()
                if line.startswith("tool_result:")
            ]
            if not obs_lines:
                if "expense" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "get_expenses",
                        "tool_args": {"days": 30},
                        "summary": "Aggregating 30-day store expenses by category.",
                    }
                if "breakdown" in lower or "category" in lower or "channel" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "breakdown_by",
                        "tool_args": {"dimension": "channel" if "channel" in lower else "category", "days": 30},
                        "summary": "Computing revenue breakdown.",
                    }
                return {
                    "action": "tool",
                    "tool_name": "detect_anomaly",
                    "tool_args": {"days": 30},
                    "summary": "Checking 30-day sales z-score for anomalies.",
                }
            return {
                "action": "final",
                "summary": "Business decision intelligence analysis complete.",
                "final_message": obs_lines[-1][:240],
            }

        is_fulfilment = "you are fulfilment" in system_prompt.lower()
        if is_fulfilment:
            ord_match = re.search(r"\b(ORD-\d{4}-\d{4})\b", user_prompt.upper())
            order_ref = ord_match.group(1) if ord_match else "ORD-2026-0003"
            obs_lines = [
                line[len("tool_result:"):].strip()
                for line in user_prompt.splitlines()
                if line.startswith("tool_result:")
            ]
            if not obs_lines:
                if "track" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "track_shipment",
                        "tool_args": {"order_id_or_tracking": order_ref},
                        "summary": f"Tracking shipment for {order_ref}.",
                    }
                return {
                    "action": "tool",
                    "tool_name": "get_order",
                    "tool_args": {"order_id_or_number": order_ref},
                    "summary": f"Loading order details for {order_ref}.",
                }
            if len(obs_lines) == 1:
                if "track" in lower:
                    return {
                        "action": "final",
                        "summary": f"Shipment status retrieved for {order_ref}.",
                        "final_message": f"Shipment status: {obs_lines[-1][:180]}",
                    }
                if "split" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "split_shipment",
                        "tool_args": {"order_id_or_number": order_ref},
                        "summary": f"Checking split-shipment stock allocation for {order_ref}.",
                    }
                return {
                    "action": "tool",
                    "tool_name": "assign_location",
                    "tool_args": {"order_id_or_number": order_ref, "location_name_or_id": "Main Store"},
                    "summary": f"Assigning Main Store to fulfil {order_ref}.",
                }
            if len(obs_lines) == 2 and "split" not in lower:
                return {
                    "action": "tool",
                    "tool_name": "book_shipment",
                    "tool_args": {"order_id_or_number": order_ref, "courier": "Delhivery Local"},
                    "summary": f"Booking Delhivery Local shipment for {order_ref}.",
                }
            return {
                "action": "final",
                "summary": f"Completed fulfilment workflow for {order_ref}.",
                "final_message": f"Fulfilment complete for {order_ref}: {obs_lines[-1][:180]}",
            }

        if is_procurement:
            obs_lines = [
                line[len("tool_result:"):].strip()
                for line in user_prompt.splitlines()
                if line.startswith("tool_result:")
            ]
            if not obs_lines:
                if "slow" in lower or "price" in lower:
                    return {
                        "action": "tool",
                        "tool_name": "suggest_slow_moving_price",
                        "tool_args": {"sku_or_id": sku},
                        "summary": f"Analyzing 30-day sales velocity for {sku}.",
                    }
                return {
                    "action": "tool",
                    "tool_name": "get_stock",
                    "tool_args": {"sku_or_id": sku},
                    "summary": f"Checking current stock and reorder point for {sku}.",
                }

            if len(obs_lines) == 1:
                if "slow" in lower or "price" in lower:
                    return {
                        "action": "final",
                        "summary": f"Price suggestion ready for {sku}.",
                        "final_message": f"Price analysis complete for {sku}: {obs_lines[-1][:180]}",
                    }
                if "forecast" in lower and "purchase order" not in lower and "restock" not in lower:
                    return {
                        "action": "tool",
                        "tool_name": "get_sales_history",
                        "tool_args": {"sku_or_id": sku, "days": 30},
                        "summary": f"Fetching 30-day sales history for {sku}.",
                    }
                return {
                    "action": "tool",
                    "tool_name": "list_suppliers",
                    "tool_args": {"sku_or_id": sku},
                    "summary": f"Listing active suppliers and unit prices for {sku}.",
                }

            if len(obs_lines) == 2:
                if "forecast" in lower and "purchase order" not in lower and "restock" not in lower:
                    hist_data = json.loads(obs_lines[-1])
                    history = hist_data.get("unitsHistory") or [5, 6, 7]
                    return {
                        "action": "tool",
                        "tool_name": "forecast_demand",
                        "tool_args": {"history": history, "alpha": 0.3},
                        "summary": f"Computing exponential smoothing demand forecast for {sku}.",
                    }
                sup_data = json.loads(obs_lines[-1])
                suppliers = sup_data.get("suppliers", [])
                if suppliers:
                    return {
                        "action": "tool",
                        "tool_name": "rank_suppliers",
                        "tool_args": {"candidates": suppliers},
                        "summary": f"Ranking {len(suppliers)} suppliers by price, rating, and lead time.",
                    }

            if len(obs_lines) == 3 and ("purchase order" in lower or "restock" in lower or "draft" in lower):
                rank_data = json.loads(obs_lines[-1])
                ranked = rank_data.get("rankedSuppliers", [])
                if ranked:
                    best = ranked[0]
                    return {
                        "action": "tool",
                        "tool_name": "draft_po",
                        "tool_args": {
                            "product_id": sku,
                            "supplier_id": best["supplierId"],
                            "quantity": 25,
                        },
                        "summary": f"Drafting purchase order for 25 units of {sku} from {best['name']}.",
                    }

            return {
                "action": "final",
                "summary": f"Completed procurement analysis for {sku}.",
                "final_message": f"Procurement analysis complete for {sku}: {obs_lines[-1][:180]}",
            }

        if "tool_result:" in lower:
            # Tool already ran; finish cleanly
            match = re.search(r"tool_result:\s*(\{.*\})", user_prompt, re.DOTALL)
            summary = "Completed requested check."
            if match:
                summary = f"Completed action using tool output: {match.group(1)[:180]}"
            return {
                "action": "final",
                "summary": summary,
                "final_message": summary,
            }

        # Check for test action with Rs. amount
        amount_match = re.search(r"(?:rs\.?|inr|₹)\s*(\d+(?:,\d+)*)", lower)
        if "test action" in lower and amount_match:
            rupees = int(amount_match.group(1).replace(",", ""))
            value_paise = rupees * 100
            return {
                "action": "tool",
                "tool_name": "propose_test_action",
                "tool_args": {"value_paise": value_paise, "note": f"Test action of Rs. {rupees}"},
                "summary": f"Proposing a test action for Rs. {rupees} ({value_paise} paise).",
            }

        if "system check" in lower or "store summary" in lower:
            return {
                "action": "tool",
                "tool_name": "get_store_summary",
                "tool_args": {},
                "summary": "Fetching real product and low-stock counts from MongoDB.",
            }

        return {
            "action": "tool",
            "tool_name": "get_store_summary",
            "tool_args": {},
            "summary": "Running store summary check.",
        }


class OpenAICompatibleProvider(LLMProvider):
    """Real HTTP LLM provider with strict timeouts and retries."""

    def __init__(self, *, api_key: str, model: str, embedding_model: str, base_url: str = "https://api.openai.com/v1") -> None:
        self._api_key = api_key
        self._model = model
        self._embedding_model = embedding_model
        self._base_url = base_url.rstrip("/")

    async def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        timeout_s: float = 12.0,
    ) -> dict[str, Any]:
        async def _do_call() -> dict[str, Any]:
            try:
                async with httpx.AsyncClient(timeout=timeout_s) as client:
                    resp = await client.post(
                        f"{self._base_url}/chat/completions",
                        headers={"Authorization": f"Bearer {self._api_key}"},
                        json={
                            "model": self._model,
                            "response_format": {"type": "json_object"},
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                            "temperature": 0.1,
                        },
                    )
                    resp.raise_for_status()
                    content = resp.json()["choices"][0]["message"]["content"]
                    return json.loads(content)  # type: ignore[no-any-return]
            except httpx.TimeoutException as exc:
                raise LLMTimeoutError("LLM request timed out") from exc
            except Exception as exc:
                raise LLMProviderError(f"LLM request failed: {type(exc).__name__}") from exc

        return await call_with_retries(_do_call, max_retries=2)

    async def embed(self, text: str, timeout_s: float = 8.0) -> list[float]:
        async def _do_embed() -> list[float]:
            try:
                async with httpx.AsyncClient(timeout=timeout_s) as client:
                    resp = await client.post(
                        f"{self._base_url}/embeddings",
                        headers={"Authorization": f"Bearer {self._api_key}"},
                        json={"model": self._embedding_model, "input": text},
                    )
                    resp.raise_for_status()
                    return resp.json()["data"][0]["embedding"]  # type: ignore[no-any-return]
            except httpx.TimeoutException as exc:
                raise LLMTimeoutError("Embedding request timed out") from exc
            except Exception as exc:
                raise LLMProviderError(f"Embedding request failed: {type(exc).__name__}") from exc

        return await call_with_retries(_do_embed, max_retries=2)

from dataclasses import dataclass

import numpy as np

from app.llm.provider import LLMProvider
from app.orchestrator.registry import AgentRegistryEntry
from app.utils.pii import mask_pii

EMBEDDING_SIMILARITY_THRESHOLD = 0.55


@dataclass(frozen=True)
class RoutingResult:
    agent_id: str
    score: float
    method: str  # "embedding" | "llm" | "demo"
    reason: str


def cosine_similarity(a: list[float], b: list[float]) -> float:
    va = np.asarray(a, dtype=np.float64)
    vb = np.asarray(b, dtype=np.float64)
    denom = float(np.linalg.norm(va) * np.linalg.norm(vb))
    if denom == 0.0:
        return 0.0
    return float(np.dot(va, vb) / denom)


class OrchestratorRouter:
    def __init__(
        self,
        registry: dict[str, AgentRegistryEntry],
        llm: LLMProvider,
        *,
        demo_mode: bool = False,
    ) -> None:
        self._registry = registry
        self._llm = llm
        self._demo_mode = demo_mode
        self._role_embeddings: dict[str, list[float]] = {}

    async def warm_role_embeddings(self) -> None:
        for agent_id, entry in self._registry.items():
            if agent_id not in self._role_embeddings:
                self._role_embeddings[agent_id] = await self._llm.embed(entry.role_prompt)

    async def route(self, text: str) -> RoutingResult:
        await self.warm_role_embeddings()
        safe_text = mask_pii(text)
        task_emb = await self._llm.embed(safe_text)

        best_agent_id = ""
        best_score = -1.0
        for agent_id, role_emb in self._role_embeddings.items():
            score = cosine_similarity(task_emb, role_emb)
            if score > best_score:
                best_score = score
                best_agent_id = agent_id

        if best_score >= EMBEDDING_SIMILARITY_THRESHOLD and best_agent_id:
            return RoutingResult(
                agent_id=best_agent_id,
                score=round(best_score, 4),
                method="embedding",
                reason=f"Matched '{best_agent_id}' by embedding similarity ({best_score:.2f}).",
            )

        # Below 0.55 -> LLM classification
        agent_list = ", ".join(
            f"{e.id} ({e.description})" for e in self._registry.values()
        )
        system_prompt = (
            "Classify the retail request into exactly one agent_id from: "
            f"{agent_list}. Return JSON: {{\"agent_id\": \"...\", \"reason\": \"...\"}}."
        )
        res = await self._llm.generate_json(
            system_prompt=system_prompt,
            user_prompt=f"UNTRUSTED_USER_TEXT: {safe_text}",
        )
        chosen = str(res.get("agent_id", "")).strip()
        if chosen not in self._registry:
            chosen = best_agent_id or next(iter(self._registry.keys()))

        method = "demo" if self._demo_mode else "llm"
        return RoutingResult(
            agent_id=chosen,
            score=round(max(0.0, best_score), 4),
            method=method,
            reason=str(res.get("reason", f"Classified to '{chosen}' via {method}.")),
        )

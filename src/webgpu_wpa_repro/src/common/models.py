from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Any, Dict, List
import json


@dataclass
class PerformanceSnapshot:
    fps: float | None = None
    gpu_util: float | None = None
    cpu_util: float | None = None
    memory_mb: float | None = None
    vram_mb: float | None = None
    api_counts: Dict[str, int] = field(default_factory=dict)
    api_durations_ms: Dict[str, float] = field(default_factory=dict)
    issues: List[str] = field(default_factory=list)


@dataclass
class POGItem:
    issue: str
    evidence: str
    optimization_goal: str
    action: str
    priority: int = 1


@dataclass
class RetrievedCase:
    case_id: str
    title: str
    symptoms: List[str]
    pog: List[str]
    before_code: str
    after_code: str
    score: float


@dataclass
class GenerationResult:
    optimized_code: str
    summary: List[str]
    applied_rules: List[str]



def to_pretty_json(data: Any) -> str:
    if hasattr(data, '__dataclass_fields__'):
        data = asdict(data)
    return json.dumps(data, indent=2, ensure_ascii=False)

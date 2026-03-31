import requests
from dataclasses import dataclass
from typing import List
from src.common.models import GenerationResult
from src.detection_module_LLM_based.prompt_builder import PromptBuilder

class RealLLMOptimizer:
    def __init__(self, api_key: str, base_url: str, model: str = "gpt-4o-mini"):
        self.api_key = api_key
        self.base_url = base_url
        self.model = model
        self.prompt_builder = PromptBuilder()

    def optimize(self, source_code: str, pog_items: list, cases: list) -> GenerationResult:
        # ✅ 构建 prompt
        prompt = self.prompt_builder.build_prompt(cases, pog_items, source_code)
        # print(prompt)

        # ✅ 调用 LLM
        response = requests.post(
            url=f"{self.base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            },
            json={
                "model": self.model,
                "messages": [
                    {
                        "role": "system",
                        "content": "你是WebGPU性能优化专家，只做性能优化，不改变功能逻辑"
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.2
            },
            timeout=60
        )

        response.raise_for_status()
        data = response.json()

        content = data["choices"][0]["message"]["content"]

        return GenerationResult(
            optimized_code=content,
            summary=["LLM生成"],
            applied_rules=["llm"]
        )
from __future__ import annotations

from typing import List, Tuple
import re

from src.common.models import GenerationResult, POGItem, RetrievedCase


class MockLLMOptimizer:
    """Deterministic code transformer.

    Replaces a cloud LLM so the project is fully reproducible offline.
    The interface is intentionally simple, so it can be swapped with a real model.
    """

    def optimize(self, source_code: str, pog_items: List[POGItem], cases: List[RetrievedCase]) -> GenerationResult:
        code = source_code
        applied: List[str] = []
        summary: List[str] = []

        if 'createBindGroup({' in code and 'bindGroupCache' not in code:
            code, changed = self._inject_bind_group_cache(code)
            if changed:
                applied.append('bind_group_cache')
                summary.append('将逐帧 createBindGroup 改为带 key 的缓存复用。')

        if 'createComputePipeline(' in code and 'createComputePipelineAsync' not in code:
            code = code.replace('createComputePipeline(', 'createComputePipelineAsync(')
            applied.append('async_pipeline')
            summary.append('将同步 createComputePipeline 替换为 createComputePipelineAsync。')

        if 'queue.writeBuffer(' in code and 'batchedWriteBuffer' not in code:
            helper = """
function batchedWriteBuffer(device, queue, targetBuffer, updates) {
  const totalSize = updates.reduce((n, item) => n + item.data.byteLength, 0);
  let offset = 0;
  for (const item of updates) {
    queue.writeBuffer(targetBuffer, item.offset ?? offset, item.data);
    offset += item.data.byteLength;
  }
}
""".strip()
            code = helper + "\n\n" + code
            applied.append('batch_write_helper')
            summary.append('插入 batchedWriteBuffer 辅助函数，便于后续合并细粒度写入。')

        if not applied:
            summary.append('未执行源代码级自动重写；请参考 POG 手工确认。')
        if cases:
            summary.append(f'参考知识库案例: {", ".join(case.case_id for case in cases[:3])}')
        return GenerationResult(optimized_code=code, summary=summary, applied_rules=applied)

    def _inject_bind_group_cache(self, code: str) -> Tuple[str, bool]:
        helper = """
const bindGroupCache = new Map();
function getOrCreateBindGroup(device, layout, entries, cacheKey) {
  if (bindGroupCache.has(cacheKey)) return bindGroupCache.get(cacheKey);
  const bindGroup = device.createBindGroup({ layout, entries });
  bindGroupCache.set(cacheKey, bindGroup);
  return bindGroup;
}
""".strip()
        pattern = re.compile(r'device\.createBindGroup\(\{\s*layout,\s*entries\s*\}\)')
        if not pattern.search(code):
            return code, False
        code = pattern.sub("getOrCreateBindGroup(device, layout, entries, cacheKey)", code, count=1)
        if 'const cacheKey =' not in code:
            code = code.replace('const entries = [', "const cacheKey = `${frameId}-${textureView.label ?? 'default'}`;\n  const entries = [", 1)
        return helper + "\n\n" + code, True

from __future__ import annotations

from typing import List

from src.common.models import POGItem, PerformanceSnapshot


class POGGenerator:
    """Generate Performance Optimization Guidance (POG).

    This module corresponds to the thesis idea of converting multimodal inputs
    (source code + observable runtime data) into concise optimization guidance.
    Here we make it reproducible with deterministic heuristics.
    """

    def generate(self, source_code: str, perf: PerformanceSnapshot) -> List[POGItem]:
        pog: List[POGItem] = []
        code_lower = source_code.lower()

        bind_group_count = perf.api_counts.get('createBindGroup', 0)
        pipeline_count = perf.api_counts.get('createComputePipeline', 0)
        write_buffer_count = perf.api_counts.get('queue.writeBuffer', 0)
        map_async_count = perf.api_counts.get('mapAsync', 0)

        if bind_group_count >= 50 or 'createbindgroup(' in code_lower:
            pog.append(
                POGItem(
                    issue='高频重复创建 BindGroup',
                    evidence=f'createBindGroup 次数={bind_group_count}',
                    optimization_goal='降低 CPU 侧对象创建和驱动校验开销',
                    action='缓存可复用的 bindGroup，按纹理/缓冲区布局复用，而不是逐帧重新创建',
                    priority=1,
                )
            )

        if pipeline_count >= 2 or 'createcomputepipeline(' in code_lower:
            pog.append(
                POGItem(
                    issue='同步创建计算管线',
                    evidence=f'createComputePipeline 次数={pipeline_count}',
                    optimization_goal='减少初始化阶段阻塞和首帧延迟',
                    action='优先使用 createComputePipelineAsync，并在初始化阶段预热缓存',
                    priority=1,
                )
            )

        if write_buffer_count >= 20:
            pog.append(
                POGItem(
                    issue='小块频繁写入 GPU Buffer',
                    evidence=f'queue.writeBuffer 次数={write_buffer_count}',
                    optimization_goal='减少 CPU-GPU 传输和命令提交开销',
                    action='批量合并写入，使用环形缓冲或 staging buffer，避免细粒度多次写入',
                    priority=2,
                )
            )

        if map_async_count >= 5:
            pog.append(
                POGItem(
                    issue='频繁 mapAsync 读回',
                    evidence=f'mapAsync 次数={map_async_count}',
                    optimization_goal='降低 GPU/CPU 同步等待',
                    action='减少读回频率，采用双缓冲或延迟读取，仅在必要时回传结果',
                    priority=2,
                )
            )

        if perf.gpu_util is not None and perf.gpu_util < 45 and perf.cpu_util is not None and perf.cpu_util > 65:
            pog.append(
                POGItem(
                    issue='CPU 侧准备与调度成为瓶颈',
                    evidence=f'CPU={perf.cpu_util}%, GPU={perf.gpu_util}%',
                    optimization_goal='提高 GPU 利用率',
                    action='合并命令编码、减少对象临时分配、将每帧常量更新批量化',
                    priority=1,
                )
            )

        if perf.fps is not None and perf.fps < 40:
            pog.append(
                POGItem(
                    issue='帧率偏低',
                    evidence=f'FPS={perf.fps}',
                    optimization_goal='提升渲染吞吐和稳定性',
                    action='减少逐帧创建 GPU 资源，避免重复编译 shader/pipeline，并复用中间对象池',
                    priority=1,
                )
            )

        if not pog:
            pog.append(
                POGItem(
                    issue='未检测到显著规则型瓶颈',
                    evidence='当前观测数据未触发高置信规则',
                    optimization_goal='给出保守优化建议',
                    action='检查资源生命周期、批量提交命令，并建立基准测试验证优化收益',
                    priority=3,
                )
            )
        return sorted(pog, key=lambda x: x.priority)

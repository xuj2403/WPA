from src.module_inference.pog_generator import POGGenerator
from src.common.models import PerformanceSnapshot


def test_pog_generator_flags_bind_group_issue():
    code = 'const bindGroup = device.createBindGroup({ layout, entries });'
    perf = PerformanceSnapshot(api_counts={'createBindGroup': 200}, fps=30, gpu_util=40, cpu_util=80)
    pog = POGGenerator().generate(code, perf)
    assert any('BindGroup' in item.issue or 'bindgroup' in item.issue.lower() for item in pog)

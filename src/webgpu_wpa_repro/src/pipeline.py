from __future__ import annotations

import argparse
from pathlib import Path

from src.common.io_utils import read_json, read_text, write_json, write_text
from src.common.models import PerformanceSnapshot, to_pretty_json
from src.module_inference.pog_generator import POGGenerator
from src.detection_module_rule_based.retriever import KnowledgeRetriever
from src.detection_module_LLM_based.code_generator import RealLLMOptimizer


def main() -> None:
    parser = argparse.ArgumentParser(description='Reproducible WPA pipeline for WebGPU optimization.')
    parser.add_argument('--code', required=True, help='Path to input JavaScript/TypeScript code.')
    parser.add_argument('--perf', required=True, help='Path to performance JSON.')
    parser.add_argument('--kb', default='data/knowledge_base', help='Knowledge base directory.')
    parser.add_argument('--top-k', type=int, default=5)
    parser.add_argument('--out-dir', default='examples/output')
    args = parser.parse_args()

    source_code = read_text(args.code)
    perf = PerformanceSnapshot(**read_json(args.perf))

    pog_generator = POGGenerator()
    pog_items = pog_generator.generate(source_code, perf)

    retriever = KnowledgeRetriever(args.kb)
    cases = retriever.retrieve(pog_items, top_k=args.top_k)

    optimizer = RealLLMOptimizer(
    api_key="你的key",
    base_url="https://api.openai.com/v1"   # 需替换 
)
    result = optimizer.optimize(source_code, pog_items, cases)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    write_json(out_dir / 'pog.json', [item.__dict__ for item in pog_items])
    write_json(out_dir / 'retrieved_cases.json', [case.__dict__ for case in cases])
    write_json(out_dir / 'generation_summary.json', result.__dict__)
    write_text(out_dir / 'optimized.js', result.optimized_code)

    print('=== POG ===')
    # print(to_pretty_json([item.__dict__ for item in pog_items]))
    print('\n=== Retrieved cases ===')
    # print(to_pretty_json([case.__dict__ for case in cases]))
    # print('\n=== Generated summary ===')
    # print(to_pretty_json(result.__dict__))
    # print(f'\nOptimized code written to: {out_dir / "optimized.js"}')


if __name__ == '__main__':
    main()

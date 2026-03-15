# WebGPU WPA Reproduction Project

这是一个**可复现、可离线运行**的代码项目，用来复现论文第五章提出的核心思路：

- `module_inference/`：根据源代码与可观测性能数据生成 **POG（Performance Optimization Guidance）**
- `detection_module_rule_based/`：从知识库中检索与当前瓶颈最相关的优化案例
- `detection_module_LLM_based/`：根据 POG + 检索结果生成最终优化后的代码

> 说明：论文中的完整系统采用多模态 RAG、领域知识库、在线推理模型等方法；本项目为了保证**你拿到后可以直接运行复现**，默认使用**可解释的规则 + TF-IDF 检索 + 可替换的 Mock LLM 优化器**。接口已经留好，后续你可以替换成 DeepSeek / Qwen / OpenAI API。

## 目录结构

```text
src/
├── detection_module_LLM_based/
│   └── code_generator.py
├── detection_module_rule_based/
│   └── retriever.py
├── module_inference/
│   └── pog_generator.py
├── common/
│   ├── io_utils.py
│   └── models.py
└── pipeline.py
```

## 对应论文第五章的映射

### 1. 离线阶段：知识库构建

论文第五章强调构建 WebGPU 领域知识库，并形成“问题/症状 -> POG -> 优化代码”的链路。本项目在 `data/knowledge_base/` 中用 JSON 样例来表达这一结构：

- `symptoms`：症状与观测特征
- `pog`：对应的性能优化引导
- `before_code` / `after_code`：优化前后代码片段

### 2. 在线阶段：WPA 推理流程

运行时执行以下流程：

1. 读取输入代码 `sample_webgpu_app.js`
2. 读取性能数据 `sample_perf.json`
3. `module_inference` 生成 POG
4. `detection_module_rule_based` 做 Top-K 检索
5. `detection_module_LLM_based` 生成优化后的代码
6. 输出：
   - `pog.json`
   - `retrieved_cases.json`
   - `generation_summary.json`
   - `optimized.js`

## 安装

```bash
cd webgpu_wpa_repro
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 运行

```bash
PYTHONPATH=. python -m src.pipeline \
  --code examples/input/sample_webgpu_app.js \
  --perf examples/input/sample_perf.json \
  --kb data/knowledge_base \
  --top-k 5 \
  --out-dir examples/output
```

## 预期输出

运行后会在 `examples/output/` 下看到：

- `pog.json`：POG 列表
- `retrieved_cases.json`：检索命中的知识库案例
- `generation_summary.json`：生成器应用了哪些优化
- `optimized.js`：自动生成的优化后代码

## 如何替换成真实 LLM

你可以把 `src/detection_module_LLM_based/code_generator.py` 中的 `MockLLMOptimizer` 替换成真实模型调用器：

- 输入：原始代码 + POG + Top-K 检索案例
- 输出：优化后的完整代码
- 建议保留当前接口：

```python
optimize(source_code: str, pog_items: List[POGItem], cases: List[RetrievedCase]) -> GenerationResult
```

## 如何扩展知识库

向 `data/knowledge_base/` 增加更多 JSON 即可。推荐字段：

```json
{
  "case_id": "case_xxx",
  "title": "问题标题",
  "tags": "关键词",
  "symptoms": ["观测现象1", "观测现象2"],
  "pog": ["优化建议1", "优化建议2"],
  "before_code": "优化前",
  "after_code": "优化后"
}
```

## 当前实现覆盖的典型优化规则

- 高频 `createBindGroup` -> 缓存 BindGroup
- 同步 `createComputePipeline` -> `createComputePipelineAsync`
- 高频 `queue.writeBuffer` -> 批量写入
- 高频 `mapAsync` -> 减少读回，改双缓冲/延迟读取
- CPU 高 / GPU 低 -> 合并命令与资源复用

## 设计取舍

为了保证离线可跑、可复现，本项目没有直接依赖浏览器、Selenium、向量数据库服务或闭源模型，而是把论文里的方法做了一个**最小可运行原型**：

- 保留 **WPA 的三段式结构**
- 保留 **POG 作为中间语义桥梁**
- 保留 **Top-K 知识检索**
- 保留 **最终代码生成模块**
- 用本地可执行实现替代外部依赖

如果你后面要把它写进论文附录或实验代码，我建议下一步补三个东西：

1. Chroma / FAISS 向量检索
2. 真实 WebGPU 日志解析器
3. 真实 LLM 代码重写器

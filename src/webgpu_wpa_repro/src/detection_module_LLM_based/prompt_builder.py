class PromptBuilder:
    """
    负责构建符合论文图5.4的prompt
    """

    @staticmethod
    def format_case(case: dict, idx: int) -> str:
        return f"""
案例{idx}：
优化前的程序为：
{case.before_code}

优化后的程序为：
{case.after_code}

性能优化引导描述：
{'; '.join(case.pog)}
"""

    def build_prompt(self, cases: list, pog: list, original_code: str) -> str:
        case_text = "\n".join([
            self.format_case(case, i + 1)
            for i, case in enumerate(cases)
        ])

        pog_text = "；".join([
            p.description if hasattr(p, "description") else str(p)
            for p in pog])
        prompt = f"""
给定一段程序及优化指导，优化该程序以生成更高效的版本，同时确保完全保留原有功能正确性。

优化指导：

{case_text}

当前任务的性能优化引导描述：
{pog_text}

原始程序：
{original_code}

要求：
1. 严格依据优化指导中的性能优化引导描述实施针对性优化，不偏离核心优化方向；
2. 确保优化后程序与原始程序功能完全一致；
3. 优先提升运行效率，同时保持程序基本可读性；
4. 输出完整优化后的程序，以及程序效率低下的原因和分析方法。
"""
        return prompt.strip()
    


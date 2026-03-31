from __future__ import annotations

from dataclasses import asdict
from pathlib import Path
from typing import List
import json

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from src.common.models import POGItem, RetrievedCase


class KnowledgeRetriever:
    # 构建向量知识库
    def __init__(self, kb_dir: str | Path) -> None:
        self.kb_dir = Path(kb_dir)
        self.docs = []
        self.payloads = []

        for path in sorted(self.kb_dir.glob('*.json')):
            payload = json.loads(path.read_text(encoding='utf-8'))
            if isinstance(payload, list):
                items = payload
            else:
                items = [payload]   

            for item in items:
                text = ' '.join(
                item.get('symptoms', []) +
                item.get('pog', []) +
                [item.get('title', ''), item.get('tags', '')]
        )
            self.docs.append(text) #用于计算相似度的“语义文本”
            self.payloads.append(item) #原始接送数据
        self.vectorizer = TfidfVectorizer(token_pattern=r'(?u)\b\w+\b') #tf-idf切词器
        self.matrix = self.vectorizer.fit_transform(self.docs) if self.docs else None #构建向量矩阵

    def retrieve(self, pog_items: List[POGItem], top_k: int = 5) -> List[RetrievedCase]:
        if not self.docs or self.matrix is None:
            return []
        query = ' '.join([f'{p.issue} {p.action} {p.evidence}' for p in pog_items])
        query_vec = self.vectorizer.transform([query])
        scores = cosine_similarity(query_vec, self.matrix)[0]
        order = scores.argsort()[::-1][:top_k]
        cases: List[RetrievedCase] = []
        for idx in order:
            payload = self.payloads[int(idx)]
            cases.append(
                RetrievedCase(
                    case_id=payload['case_id'],
                    title=payload['title'],
                    symptoms=payload['symptoms'],
                    pog=payload['pog'],
                    before_code=payload['before_code'],
                    after_code=payload['after_code'],
                    score=float(scores[int(idx)]),
                )
            )
        return cases

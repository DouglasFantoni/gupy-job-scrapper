"""
Nota de aderência de uma vaga à stack desejada.

A conta é simples de propósito, para dar para explicar olhando a tela:
- cada termo preferido achado no título ou na descrição vale a mesma fração de 100;
- cada termo de penalidade achado tira PENALTY_PER_TERM pontos;
- o resultado fica entre 0 e 100.
Sem nenhum termo configurado não há o que ranquear e a nota é None.
"""
import re
from typing import Dict, List, Optional

from gupy_scraper.utils import build_keyword_pattern

PENALTY_PER_TERM = 20


def _clean_terms(terms: Optional[List[str]]) -> List[str]:
    seen = set()
    cleaned = []
    for term in terms or []:
        term = (term or '').strip()
        key = term.lower()
        if term and key not in seen:
            seen.add(key)
            cleaned.append(term)
    return cleaned


def _found_terms(terms: List[str], text: str) -> List[str]:
    return [term for term in terms if re.search(build_keyword_pattern(term.lower()), text)]


def score_vacancy(
    title: str,
    description: str,
    preferred_keywords: Optional[List[str]] = None,
    penalty_keywords: Optional[List[str]] = None,
) -> Dict:
    """Retorna {'score': int | None, 'matched_keywords': [...], 'penalized_keywords': [...]}."""
    preferred = _clean_terms(preferred_keywords)
    penalty = _clean_terms(penalty_keywords)

    if not preferred and not penalty:
        return {'score': None, 'matched_keywords': [], 'penalized_keywords': []}

    text = f"{title or ''}\n{description or ''}".lower()
    matched = _found_terms(preferred, text)
    penalized = _found_terms(penalty, text)

    base = 100 * len(matched) / len(preferred) if preferred else 100
    # int(x + 0.5) em vez de round(): round arredonda .5 para o par (12.5 -> 12)
    score = int(base + 0.5) - PENALTY_PER_TERM * len(penalized)

    return {
        'score': max(0, min(100, score)),
        'matched_keywords': matched,
        'penalized_keywords': penalized,
    }

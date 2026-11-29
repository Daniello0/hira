#!/usr/bin/env python3
"""Fill vacancies.sparse_embedding via FlagEmbedding BGE-M3 lexical weights (ADR-063 offline path)."""

from __future__ import annotations

import json
import os
import sys
from typing import Any

try:
    import psycopg2
    from FlagEmbedding import BGEM3FlagModel
except ImportError as exc:  # pragma: no cover
    sys.stderr.write(
        "Install: pip install -r benchmark/scripts/requirements-sparse.txt\n",
    )
    raise SystemExit(1) from exc


def lexical_to_json(lexical: dict[Any, Any]) -> dict[str, list[float]]:
    indices: list[int] = []
    values: list[float] = []
    for key, weight in lexical.items():
        w = float(weight)
        if w <= 0:
            continue
        idx = int(key) if isinstance(key, int) or str(key).isdigit() else int(str(key))
        indices.append(idx)
        values.append(w)
    return {"indices": indices, "values": values}


def main() -> None:
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        sys.stderr.write("Set DATABASE_URL\n")
        raise SystemExit(1)
    batch_size = int(os.environ.get("SPARSE_BATCH_SIZE", "8"))
    limit = int(os.environ.get("SPARSE_LIMIT", "0"))
    model = BGEM3FlagModel("BAAI/bge-m3", use_fp16=False)
    conn = psycopg2.connect(database_url)
    conn.autocommit = False
    updated = 0
    with conn:
        with conn.cursor() as cur:
            while True:
                cur.execute(
                    """
                    SELECT id::text, title, description
                    FROM vacancies
                    WHERE status = 'ACTIVE'
                      AND embedding IS NOT NULL
                      AND sparse_embedding IS NULL
                    ORDER BY id
                    LIMIT %s
                    """,
                    (batch_size if limit == 0 else min(batch_size, limit - updated),),
                )
                rows = cur.fetchall()
                if not rows or (limit > 0 and updated >= limit):
                    break
                texts = [f"{title}\n{description or ''}" for _id, title, description in rows]
                out = model.encode(texts, return_dense=False, return_sparse=True, return_colbert_vecs=False)
                weights = out["lexical_weights"]
                for (vac_id, _t, _d), lexical in zip(rows, weights, strict=True):
                    cur.execute(
                        "UPDATE vacancies SET sparse_embedding = %s::jsonb WHERE id = %s",
                        (json.dumps(lexical_to_json(lexical)), vac_id),
                    )
                    updated += 1
                conn.commit()
                sys.stderr.write(f"sparse updated {updated}\n")
                if limit > 0 and updated >= limit:
                    break
    sys.stdout.write(f"done updated={updated}\n")


if __name__ == "__main__":
    main()
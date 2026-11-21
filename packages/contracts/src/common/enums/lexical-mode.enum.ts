/**
 * How the lexical branch is built.
 * Production search leaves this unset and uses BM25 only. Sparse BGE-M3 is for ablations.
 */
export enum LexicalMode {
  Bm25 = 'BM25',
  Sparse = 'SPARSE',
  Both = 'BOTH',
}

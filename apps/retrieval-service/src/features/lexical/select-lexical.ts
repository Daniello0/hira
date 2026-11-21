import { LexicalMode } from '@hira/contracts';
import type { BranchHit } from '../search/branch-hit';
import { fuseLexical } from './fuse-lexical';

export interface LexicalPorts {
  bm25(): Promise<BranchHit[]>;
  sparse(): Promise<BranchHit[]>;
}

/** BM25, sparse BGE-M3, or both fused into the one lexical list the ranker expects. */
export async function selectLexical(mode: LexicalMode, ports: LexicalPorts): Promise<BranchHit[]> {
  if (mode === LexicalMode.Sparse) return ports.sparse();
  if (mode === LexicalMode.Both) return fuseLexical(await ports.bm25(), await ports.sparse());
  return ports.bm25();
}

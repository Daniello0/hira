/**
 * Dense encoder an ablation may select.
 * Production search leaves this unset and uses BGE-M3.
 */
export enum DenseEncoder {
  BgeM3 = 'BGE_M3',
  MiniLm = 'MINILM',
}

import type { MigrationInterface, QueryRunner } from 'typeorm';

export const ABLATION_VECTORS_UP = [
  'ALTER TABLE vacancies ADD COLUMN IF NOT EXISTS embedding_minilm vector(384)',
  'ALTER TABLE vacancies ADD COLUMN IF NOT EXISTS sparse_embedding jsonb',
  `CREATE INDEX IF NOT EXISTS idx_vac_emb_minilm_hnsw
    ON vacancies USING hnsw (embedding_minilm vector_cosine_ops)
    WITH (m = 16, ef_construction = 64)`,
];

export const ABLATION_VECTORS_DOWN = [
  'DROP INDEX IF EXISTS idx_vac_emb_minilm_hnsw',
  'ALTER TABLE vacancies DROP COLUMN IF EXISTS sparse_embedding',
  'ALTER TABLE vacancies DROP COLUMN IF EXISTS embedding_minilm',
];

/** Columns the chapter-4 ablations read: MiniLM-384 and sparse BGE-M3. Production search ignores both. */
export class AblationVectors1769000000000 implements MigrationInterface {
  public readonly name = 'AblationVectors1769000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of ABLATION_VECTORS_UP) await queryRunner.query(statement);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of ABLATION_VECTORS_DOWN) await queryRunner.query(statement);
  }
}

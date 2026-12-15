import { Column, type ColumnOptions } from 'typeorm';
import { EMBEDDING_DIMENSION } from './database.constants';

const vectorColumnType = 'vector' as ColumnOptions['type'];

/** Nullable pgvector column. HNSW indexes are created in SQL, not by synchronize. */
export function VectorColumn(dimension: number = EMBEDDING_DIMENSION): PropertyDecorator {
  return Column({
    type: vectorColumnType,
    length: dimension,
    nullable: true,
  });
}

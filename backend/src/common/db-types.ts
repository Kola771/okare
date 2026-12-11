import * as dotenv from 'dotenv';
dotenv.config();

export const isPostgres = (process.env.DB_TYPE || 'postgres') === 'postgres';

export const DB_JSON = isPostgres ? 'jsonb' : 'json';
export const DB_UUID_COL = isPostgres
  ? { type: 'uuid' as const }
  : { type: 'varchar' as const, length: 36 };

/** Colonne tableau de texte : TEXT[] natif en PG, JSON en MySQL. */
export const DB_TEXT_ARRAY = isPostgres
  ? { type: 'text' as const, array: true }
  : { type: 'json' as const };

/** Colonne tableau d'UUID : UUID[] natif en PG, JSON en MySQL. */
export const DB_UUID_ARRAY = isPostgres
  ? { type: 'uuid' as const, array: true }
  : { type: 'json' as const };

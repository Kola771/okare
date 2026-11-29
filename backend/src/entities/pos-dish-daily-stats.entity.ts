import { Entity, PrimaryColumn, Column } from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';

/**
 * Table "pos_dish_daily_stats" — stats journalières par plat.
 * Clé composite (posId, dishId, businessDate).
 */
@Entity('pos_dish_daily_stats')
export class PosDishDailyStats {
  @PrimaryColumn({ ...DB_UUID_COL })
  posId!: string;

  @PrimaryColumn({ ...DB_UUID_COL })
  dishId!: string;

  @PrimaryColumn({ type: 'date' })
  businessDate!: string;

  @Column({ type: 'int', default: 0 })
  views!: number;

  @Column({ type: 'int', default: 0 })
  contacts!: number;

  @Column({ type: 'int', default: 0 })
  confirmed!: number;
}

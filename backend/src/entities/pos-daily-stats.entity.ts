import { Entity, PrimaryColumn, Column } from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';

/**
 * Table "pos_daily_stats" — stats journalières par point de vente.
 * Clé composite (posId, businessDate).
 */
@Entity('pos_daily_stats')
export class PosDailyStats {
  @PrimaryColumn({ ...DB_UUID_COL })
  posId!: string;

  @PrimaryColumn({ type: 'date' })
  businessDate!: string;

  @Column({ type: 'int', default: 0 })
  impressions!: number;

  @Column({ type: 'int', default: 0 })
  promotedImpressions!: number;

  @Column({ type: 'int', default: 0 })
  views!: number;

  @Column({ type: 'int', default: 0 })
  dishViews!: number;

  @Column({ type: 'int', default: 0 })
  qrScans!: number;

  @Column({ type: 'int', default: 0 })
  whatsappContacts!: number;

  @Column({ type: 'int', default: 0 })
  callContacts!: number;

  @Column({ type: 'int', default: 0 })
  uniqueClients!: number;

  @Column({ type: 'int', default: 0 })
  confirmedOrders!: number;
}

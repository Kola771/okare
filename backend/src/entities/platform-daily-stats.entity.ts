import { Entity, PrimaryColumn, Column } from 'typeorm';

/**
 * Table "platform_daily_stats" — stats journalières agrégées de la plateforme.
 * PK = businessDate (une ligne par jour).
 */
@Entity('platform_daily_stats')
export class PlatformDailyStats {
  @PrimaryColumn({ type: 'date' })
  businessDate!: string;

  @Column({ type: 'int', default: 0 })
  uniqueVisitors!: number;

  @Column({ type: 'int', default: 0 })
  sessions!: number;

  @Column({ type: 'int', default: 0 })
  pageViews!: number;

  @Column({ type: 'int', default: 0 })
  newSignups!: number;

  @Column({ type: 'int', default: 0 })
  activeVendors!: number;

  @Column({ type: 'int', default: 0 })
  totalContacts!: number;

  @Column({ type: 'int', default: 0 })
  totalOrders!: number;
}

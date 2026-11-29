import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';
import { PointOfSale } from './point-of-sale.entity';

/**
 * Table "stats_share_links" — liens de partage de statistiques.
 * PK = token (64 caractères hex). Peut être révoqué.
 */
@Entity('stats_share_links')
export class StatsShareLink {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  token!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL })
  createdById!: string;

  @Column({ type: 'timestamp' })
  expiresAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pos!: PointOfSale;
}

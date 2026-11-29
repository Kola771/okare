import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON, isPostgres } from '../common/db-types';
import { PointOfSale } from './point-of-sale.entity';

export enum DayStatusSource {
  TEAM = 'TEAM',
  VENDOR = 'VENDOR',
  CLIENT_REPORTS = 'CLIENT_REPORTS',
  AUTO = 'AUTO',
}

/**
 * Table "pos_day_overrides" — exceptions horaires pour un point de vente.
 * Contrainte unique (posId, businessDate).
 */
@Entity('pos_day_overrides')
@Unique('UQ_pos_day_overrides_posId_date', ['posId', 'businessDate'])
export class PosDayOverride {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ type: 'date' })
  businessDate!: string;

  @Column({ type: 'boolean' })
  isClosed!: boolean;

  @Column({ type: DB_JSON, nullable: true })
  ranges!: Record<string, unknown>[] | null;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: DayStatusSource }
      : { type: 'varchar', length: 20 },
  )
  source!: DayStatusSource;

  @Column({ ...DB_UUID_COL, nullable: true })
  createdById!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;
}

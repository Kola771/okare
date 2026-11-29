import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { AdPlan } from './subscription-order.entity';
import { Zone } from './zone.entity';
import { PointOfSale } from './point-of-sale.entity';

export enum WaitlistStatus {
  WAITING = 'WAITING',
  OFFERED = 'OFFERED',
  CONVERTED = 'CONVERTED',
  EXPIRED = 'EXPIRED',
  LEFT = 'LEFT',
}

/**
 * Table "waitlist_entries" — liste d'attente pour un créneau publicitaire.
 * Statuts : WAITING, OFFERED, CONVERTED, EXPIRED, LEFT.
 */
@Entity('waitlist_entries')
export class WaitlistEntry {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  zoneId!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: AdPlan }
      : { type: 'varchar', length: 10 },
  )
  plan!: AdPlan;

  @Column({ type: 'date' })
  wantedStart!: string;

  @Column({ type: 'date' })
  wantedEnd!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: WaitlistStatus, default: WaitlistStatus.WAITING }
      : { type: 'varchar', length: 15, default: WaitlistStatus.WAITING },
  )
  status!: WaitlistStatus;

  @Column({ type: 'timestamp', nullable: true })
  offeredAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  offerExpiresAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => Zone, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'zoneId' })
  zone!: Zone;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pos!: PointOfSale;
}

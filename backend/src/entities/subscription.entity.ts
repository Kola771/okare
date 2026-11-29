import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { AdPlan } from './subscription-order.entity';
import { PointOfSale } from './point-of-sale.entity';
import { Vendor } from './vendor.entity';
import { SubscriptionOrder } from './subscription-order.entity';

export enum SubscriptionStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  PAID = 'PAID',
  ENDED = 'ENDED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  REFUNDED = 'REFUNDED',
}

/**
 * Table "subscriptions" — abonnements publicitaires d'un point de vente.
 * Lié à une commande, un POS et un vendeur.
 */
@Entity('subscriptions')
@Index('IDX_subscriptions_posId_status', ['posId', 'status'])
@Index('IDX_subscriptions_status_dates', ['status', 'startDate', 'endDate'])
export class Subscription {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  orderId!: string | null;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: AdPlan }
      : { type: 'varchar', length: 10 },
  )
  plan!: AdPlan;

  @Column({ type: 'date' })
  startDate!: string;

  @Column({ type: 'date' })
  endDate!: string;

  @Column({ type: 'int' })
  days!: number;

  @Column({ type: 'boolean' })
  isMainPos!: boolean;

  @Column({ type: 'int' })
  baseXof!: number;

  @Column({ type: 'int', default: 0 })
  discountPct!: number;

  @Column({ type: 'int' })
  totalXof!: number;

  @Column(
    isPostgres
      ? { type: 'enum', enum: SubscriptionStatus, default: SubscriptionStatus.PENDING_PAYMENT }
      : { type: 'varchar', length: 20, default: SubscriptionStatus.PENDING_PAYMENT },
  )
  status!: SubscriptionStatus;

  @Column({ type: 'boolean', default: false })
  isComplimentary!: boolean;

  @Column({ type: 'text', nullable: true })
  complimentaryReason!: string | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  renewedFromId!: string | null;

  @Column({ ...DB_UUID_COL })
  createdById!: string;

  @Column({ type: 'timestamp', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  cancelledAt!: Date | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  cancelledById!: string | null;

  @Column({ type: 'text', nullable: true })
  cancelReason!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => SubscriptionOrder, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'orderId' })
  order!: SubscriptionOrder | null;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pos!: PointOfSale;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendorId' })
  vendor!: Vendor;
}

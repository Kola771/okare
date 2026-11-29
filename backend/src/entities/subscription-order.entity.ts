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
import { Vendor } from './vendor.entity';

export enum AdPlan {
  DAY = 'DAY',
  PERIOD = 'PERIOD',
  MONTH = 'MONTH',
  PREMIUM = 'PREMIUM',
}

export enum OrderStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  PAID = 'PAID',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

export enum PaymentOrigin {
  VENDOR_APP = 'VENDOR_APP',
  PAYMENT_LINK = 'PAYMENT_LINK',
}

/**
 * Table "subscription_orders" — commandes d'abonnement publicitaire.
 * Regroupe un ou plusieurs abonnements avec le montant total.
 */
@Entity('subscription_orders')
@Index('IDX_subscription_orders_vendorId_status', ['vendorId', 'status'])
export class SubscriptionOrder {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30, unique: true })
  number!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: PaymentOrigin }
      : { type: 'varchar', length: 20 },
  )
  origin!: PaymentOrigin;

  @Column(
    isPostgres
      ? { type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING_PAYMENT }
      : { type: 'varchar', length: 20, default: OrderStatus.PENDING_PAYMENT },
  )
  status!: OrderStatus;

  @Column({ type: 'int' })
  subtotalXof!: number;

  @Column({ type: 'int' })
  discountXof!: number;

  @Column({ type: 'int' })
  totalXof!: number;

  @Column({ type: 'timestamp', nullable: true })
  holdUntil!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  receiptUrl!: string | null;

  @Column({ ...DB_UUID_COL })
  createdById!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendorId' })
  vendor!: Vendor;
}

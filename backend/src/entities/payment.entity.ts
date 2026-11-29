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
import { DB_UUID_COL, DB_JSON, isPostgres } from '../common/db-types';
import { PaymentOrigin } from './subscription-order.entity';
import { SubscriptionOrder } from './subscription-order.entity';
import { Vendor } from './vendor.entity';

export enum PaymentMethod {
  MTN = 'MTN',
  MOOV = 'MOOV',
  CELTIIS = 'CELTIIS',
  CARD = 'CARD',
  OTHER = 'OTHER',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  DECLINED = 'DECLINED',
  CANCELED = 'CANCELED',
  EXPIRED = 'EXPIRED',
  REFUNDED = 'REFUNDED',
}

/**
 * Table "payments" — paiements FedaPay liés aux commandes.
 * Stocke montant, méthode, statut et infos du prestataire.
 */
@Entity('payments')
@Index('IDX_payments_status_createdAt', ['status', 'createdAt'])
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  orderId!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column({ type: 'int' })
  amountXof!: number;

  @Column({ type: 'int', nullable: true })
  feeXof!: number | null;

  @Column({ type: 'varchar', length: 10, default: 'XOF' })
  currency!: string;

  @Column({ type: 'varchar', length: 30, default: 'FEDAPAY' })
  provider!: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  providerTransactionId!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  providerReference!: string | null;

  @Column({ type: 'text', nullable: true })
  checkoutUrl!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: PaymentMethod, nullable: true }
      : { type: 'varchar', length: 10, nullable: true },
  )
  method!: PaymentMethod | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  payerPhone!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  payerName!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  payerEmail!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING }
      : { type: 'varchar', length: 10, default: PaymentStatus.PENDING },
  )
  status!: PaymentStatus;

  @Column(
    isPostgres
      ? { type: 'enum', enum: PaymentOrigin }
      : { type: 'varchar', length: 20 },
  )
  origin!: PaymentOrigin;

  @Column({ ...DB_UUID_COL })
  initiatedById!: string;

  @Column({ type: 'timestamp', nullable: true })
  approvedAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  failedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  failureReason!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  refundedAt!: Date | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  refundedById!: string | null;

  @Column({ type: 'text', nullable: true })
  refundReason!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true, unique: true })
  receiptNumber!: string | null;

  @Column({ type: DB_JSON, nullable: true })
  lastProviderStatus!: Record<string, unknown> | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => SubscriptionOrder, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order!: SubscriptionOrder;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendorId' })
  vendor!: Vendor;
}

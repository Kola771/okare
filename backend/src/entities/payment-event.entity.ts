import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON } from '../common/db-types';
import { Payment } from './payment.entity';

/**
 * Table "payment_events" — webhooks reçus du prestataire de paiement.
 * Stocke le payload brut et la validité de la signature.
 */
@Entity('payment_events')
@Index('IDX_payment_events_providerTransactionId', ['providerTransactionId'])
export class PaymentEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30, default: 'FEDAPAY' })
  provider!: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  providerEventId!: string | null;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 255 })
  providerTransactionId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  paymentId!: string | null;

  @Column({ type: DB_JSON })
  payload!: Record<string, unknown>;

  @Column({ type: 'boolean' })
  signatureValid!: boolean;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  receivedAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  processedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @ManyToOne(() => Payment, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'paymentId' })
  payment!: Payment | null;
}

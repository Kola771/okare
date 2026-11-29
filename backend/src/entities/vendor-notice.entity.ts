import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { NoticeChannel } from './subscription-launch.entity';
import { Vendor } from './vendor.entity';
import { SubscriptionLaunch } from './subscription-launch.entity';

export enum NoticeKind {
  ANNOUNCEMENT = 'ANNOUNCEMENT',
  REMINDER = 'REMINDER',
  LAST_DAY = 'LAST_DAY',
  NOTICE_ENDED = 'NOTICE_ENDED',
  RECEIPT = 'RECEIPT',
}

export enum NoticeStatus {
  QUEUED = 'QUEUED',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
}

/**
 * Table "vendor_notices" — messages envoyés aux vendeurs.
 * Canaux : WhatsApp, e-mail, in-app. Statuts : QUEUED → SENT → DELIVERED.
 */
@Entity('vendor_notices')
@Index('IDX_vendor_notices_vendorId_kind', ['vendorId', 'kind'])
export class VendorNotice {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  launchId!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: NoticeKind }
      : { type: 'varchar', length: 20 },
  )
  kind!: NoticeKind;

  @Column(
    isPostgres
      ? { type: 'enum', enum: NoticeChannel }
      : { type: 'varchar', length: 10 },
  )
  channel!: NoticeChannel;

  @Column(
    isPostgres
      ? { type: 'enum', enum: NoticeStatus, default: NoticeStatus.QUEUED }
      : { type: 'varchar', length: 10, default: NoticeStatus.QUEUED },
  )
  status!: NoticeStatus;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  providerRef!: string | null;

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  sentAt!: Date | null;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendorId' })
  vendor!: Vendor;

  @ManyToOne(() => SubscriptionLaunch, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'launchId' })
  launch!: SubscriptionLaunch | null;
}

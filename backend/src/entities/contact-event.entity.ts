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
import { PointOfSale } from './point-of-sale.entity';
import { User } from './user.entity';

export enum ContactChannel {
  WHATSAPP = 'WHATSAPP',
  CALL = 'CALL',
}

export enum ContactSource {
  HOME = 'HOME',
  SEARCH = 'SEARCH',
  MAP = 'MAP',
  DISH_PAGE = 'DISH_PAGE',
  POS_PAGE = 'POS_PAGE',
  FAVORITES = 'FAVORITES',
  QR = 'QR',
  PUSH = 'PUSH',
}

/**
 * Table "contact_events" — prises de contact client → point de vente.
 * Stocke le canal (WhatsApp, appel), la source (QR, recherche), et les snapshots.
 */
@Entity('contact_events')
@Index('IDX_contact_events_posId_createdAt', ['posId', 'createdAt'])
@Index('IDX_contact_events_userId_createdAt', ['userId', 'createdAt'])
export class ContactEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  dishId!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  dishNameSnap!: string | null;

  @Column({ type: 'int', nullable: true })
  dishPriceSnap!: number | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  dishCategoryId!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ContactChannel }
      : { type: 'varchar', length: 20 },
  )
  channel!: ContactChannel;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ContactSource }
      : { type: 'varchar', length: 20 },
  )
  source!: ContactSource;

  @Column({ ...DB_UUID_COL })
  posZoneId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  viewerZoneId!: string | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  subscriptionId!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  deviceId!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  ipHash!: string | null;

  @Column({ type: 'boolean', default: true })
  isCounted!: boolean;

  @Column({ type: 'text', nullable: true })
  notCountedReason!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}

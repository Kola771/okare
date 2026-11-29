import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON, isPostgres } from '../common/db-types';

export enum MediaOwner {
  POS = 'POS',
  DISH = 'DISH',
  USER = 'USER',
  REVIEW = 'REVIEW',
  REPORT = 'REPORT',
}

export enum MediaStatus {
  PROCESSING = 'PROCESSING',
  READY = 'READY',
  REJECTED = 'REJECTED',
}

/**
 * Table "media" — photos associées aux points de vente ou vendeurs.
 * Stocke les métadonnées (clé, URL, variantes thumb/medium/large).
 */
@Entity('media')
@Index('IDX_media_owner', ['ownerType', 'ownerId', 'sortOrder'])
export class Media {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: MediaOwner }
      : { type: 'varchar', length: 20 },
  )
  ownerType!: MediaOwner;

  @Column({ ...DB_UUID_COL })
  ownerId!: string;

  @Column({ type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ type: 'text' })
  originalKey!: string;

  @Column({ type: DB_JSON })
  variants!: Record<string, unknown>;

  @Column({ type: 'int', nullable: true })
  width!: number | null;

  @Column({ type: 'int', nullable: true })
  height!: number | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: MediaStatus, default: MediaStatus.PROCESSING }
      : { type: 'varchar', length: 20, default: MediaStatus.PROCESSING },
  )
  status!: MediaStatus;

  @Column({ type: 'text', nullable: true })
  rejectionReason!: string | null;

  @Column({ ...DB_UUID_COL })
  uploadedById!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  deletedAt!: Date | null;
}

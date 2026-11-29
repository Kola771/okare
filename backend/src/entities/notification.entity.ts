import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON, isPostgres } from '../common/db-types';
import { User } from './user.entity';

export enum NotificationType {
  FAVORITE_SPECIAL = 'FAVORITE_SPECIAL',
  FOLLOW_UP = 'FOLLOW_UP',
  PAYMENT_APPROVED = 'PAYMENT_APPROVED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  SUBSCRIPTION_NOTICE = 'SUBSCRIPTION_NOTICE',
  SUBSCRIPTION_ENDING = 'SUBSCRIPTION_ENDING',
  REVIEW_RECEIVED = 'REVIEW_RECEIVED',
  REPORT_RESOLVED = 'REPORT_RESOLVED',
  SYSTEM = 'SYSTEM',
}

/**
 * Table "notifications" — notifications in-app pour les utilisateurs.
 * 9 types possibles. Index sur (userId, readAt).
 */
@Entity('notifications')
@Index('IDX_notifications_userId_readAt', ['userId', 'readAt'])
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: NotificationType }
      : { type: 'varchar', length: 30 },
  )
  type!: NotificationType;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  link!: string | null;

  @Column({ type: DB_JSON, nullable: true })
  data!: Record<string, unknown> | null;

  @Column({ type: 'timestamp', nullable: true })
  readAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  pushedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}

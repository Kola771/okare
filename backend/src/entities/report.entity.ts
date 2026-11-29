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
import { User } from './user.entity';

export enum ReportTarget {
  POS = 'POS',
  DISH = 'DISH',
  REVIEW = 'REVIEW',
  USER = 'USER',
}

export enum ReportReason {
  WRONG_INFO = 'WRONG_INFO',
  WRONG_PRICE = 'WRONG_PRICE',
  CLOSED_TODAY = 'CLOSED_TODAY',
  WRONG_HOURS = 'WRONG_HOURS',
  CLOSED_PERMANENTLY = 'CLOSED_PERMANENTLY',
  NO_ANSWER = 'NO_ANSWER',
  FAKE_REVIEW = 'FAKE_REVIEW',
  FOOD_SAFETY = 'FOOD_SAFETY',
  INAPPROPRIATE = 'INAPPROPRIATE',
  FRAUD = 'FRAUD',
  OTHER = 'OTHER',
}

export enum ReportStatus {
  OPEN = 'OPEN',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

/**
 * Table "reports" — signalements de contenu.
 * 11 motifs possibles. Résolution par un admin.
 */
@Entity('reports')
@Index('IDX_reports_status_createdAt', ['status', 'createdAt'])
export class Report {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ReportTarget }
      : { type: 'varchar', length: 20 },
  )
  targetType!: ReportTarget;

  @Column({ ...DB_UUID_COL, nullable: true })
  posId!: string | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  dishId!: string | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  reviewId!: string | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  targetUserId!: string | null;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ReportReason }
      : { type: 'varchar', length: 30 },
  )
  reason!: ReportReason;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column({ type: 'date' })
  businessDate!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ReportStatus, default: ReportStatus.OPEN }
      : { type: 'varchar', length: 20, default: ReportStatus.OPEN },
  )
  status!: ReportStatus;

  @Column({ ...DB_UUID_COL, nullable: true })
  resolvedById!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  resolvedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  resolution!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}

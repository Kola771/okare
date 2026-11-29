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
import { PointOfSale } from './point-of-sale.entity';
import { User } from './user.entity';

export enum ReviewStatus {
  PUBLISHED = 'PUBLISHED',
  HIDDEN = 'HIDDEN',
  REMOVED = 'REMOVED',
}

/**
 * Table "reviews" — avis clients sur un point de vente.
 * Contrainte unique sur contactId. Modération via status (PENDING, PUBLISHED, HIDDEN).
 */
@Entity('reviews')
@Index('IDX_reviews_posId_status', ['posId', 'status'])
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  dishId!: string | null;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column({ ...DB_UUID_COL, unique: true })
  contactId!: string;

  @Column({ type: 'int' })
  rating!: number;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ReviewStatus, default: ReviewStatus.PUBLISHED }
      : { type: 'varchar', length: 20, default: ReviewStatus.PUBLISHED },
  )
  status!: ReviewStatus;

  @Column({ type: 'text', nullable: true })
  hiddenReason!: string | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  hiddenById!: string | null;

  @Column({ type: 'text', nullable: true })
  vendorReply!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  vendorRepliedAt!: Date | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  vendorRepliedById!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}

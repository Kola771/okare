import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON } from '../common/db-types';
import { User } from './user.entity';

/**
 * Table "push_subscriptions" — abonnements push (Web Push API).
 * Endpoint unique par utilisateur/appareil. Clés p256dh et auth en JSON.
 */
@Entity('push_subscriptions')
export class PushSubscription {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column({ type: 'text', unique: true })
  endpoint!: string;

  @Column({ type: DB_JSON })
  keys!: Record<string, unknown>;

  @Column({ type: 'text', nullable: true })
  userAgent!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  lastUsedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}

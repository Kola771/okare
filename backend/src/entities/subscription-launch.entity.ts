import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { DB_UUID_COL, DB_JSON, isPostgres } from '../common/db-types';

export enum NoticeChannel {
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL',
  IN_APP = 'IN_APP',
}

/**
 * Table "subscription_launches" — campagnes de lancement d'abonnements.
 * Stocke le template du message et les canaux de diffusion.
 */
@Entity('subscription_launches')
export class SubscriptionLaunch {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  activatedById!: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  activatedAt!: Date;

  @Column({ type: 'int' })
  minVendorAgeDays!: number;

  @Column({ type: 'int' })
  noticeDays!: number;

  @Column(
    isPostgres
      ? { type: 'enum', enum: NoticeChannel, array: true }
      : { type: DB_JSON },
  )
  channels!: NoticeChannel[];

  @Column({ type: 'text' })
  messageTemplate!: string;

  @Column({ type: 'int', default: 0 })
  vendorsNotified!: number;

  @Column({ type: 'timestamp', nullable: true })
  deactivatedAt!: Date | null;

  @Column({ ...DB_UUID_COL, nullable: true })
  deactivatedById!: string | null;

  @Column({ type: 'text', nullable: true })
  deactivationReason!: string | null;
}

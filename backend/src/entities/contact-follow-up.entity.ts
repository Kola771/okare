import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  PrimaryColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { ContactEvent } from './contact-event.entity';

export enum FollowUpAnswer {
  YES = 'YES',
  NOT_YET = 'NOT_YET',
  NO = 'NO',
}

/**
 * Table "contact_follow_ups" — suivi après une prise de contact.
 * La PK est contactId (pas auto-générée).
 */
@Entity('contact_follow_ups')
@Index('IDX_contact_follow_ups_userId_answer', ['userId', 'answer'])
export class ContactFollowUp {
  @PrimaryColumn({ ...DB_UUID_COL })
  contactId!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column({ type: 'boolean', default: false })
  askDish!: boolean;

  @Column({ type: 'int', default: 0 })
  askCount!: number;

  @Column({ type: 'timestamp', nullable: true })
  askedAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  nextAskAt!: Date | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: FollowUpAnswer, nullable: true }
      : { type: 'varchar', length: 20, nullable: true },
  )
  answer!: FollowUpAnswer | null;

  @Column({ type: 'timestamp', nullable: true })
  answeredAt!: Date | null;

  @ManyToOne(() => ContactEvent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contactId' })
  contact!: ContactEvent;
}

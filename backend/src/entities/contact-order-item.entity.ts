import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { ContactEvent } from './contact-event.entity';

export enum OrderItemOrigin {
  DISH_BUTTON = 'DISH_BUTTON',
  DECLARED = 'DECLARED',
}

/**
 * Table "contact_order_items" — articles commandés lors d'un contact.
 * Lié à un contact_event par contactId.
 */
@Entity('contact_order_items')
export class ContactOrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  contactId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  dishId!: string | null;

  @Column({ type: 'varchar', length: 255 })
  dishNameSnap!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  dishCategoryId!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: OrderItemOrigin }
      : { type: 'varchar', length: 20 },
  )
  origin!: OrderItemOrigin;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => ContactEvent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contactId' })
  contact!: ContactEvent;
}

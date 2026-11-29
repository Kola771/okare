import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  PrimaryColumn,
} from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';
import { User } from './user.entity';
import { PointOfSale } from './point-of-sale.entity';

/**
 * Table "favorites" — favoris des clients.
 * Clé primaire composite (userId, posId).
 */
@Entity('favorites')
export class Favorite {
  @PrimaryColumn({ ...DB_UUID_COL })
  userId!: string;

  @PrimaryColumn({ ...DB_UUID_COL })
  posId!: string;

  @Column({ type: 'boolean', default: true })
  notifyDaily!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;
}

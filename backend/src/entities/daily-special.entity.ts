import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
  Unique,
} from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';
import { PointOfSale } from './point-of-sale.entity';
import { Dish } from './dish.entity';

/**
 * Table "daily_specials" — plats du jour.
 * Contrainte unique (posId, dishId, businessDate). Pas de soft delete.
 */
@Entity('daily_specials')
@Unique('UQ_daily_specials_pos_dish_date', ['posId', 'dishId', 'businessDate'])
@Index('IDX_daily_specials_businessDate', ['businessDate'])
export class DailySpecial {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL })
  dishId!: string;

  @Column({ type: 'date' })
  businessDate!: string;

  @Column({ type: 'int', nullable: true })
  priceTodayXof!: number | null;

  @Column({ ...DB_UUID_COL })
  createdById!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;

  @ManyToOne(() => Dish, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'dishId' })
  dish!: Dish;
}

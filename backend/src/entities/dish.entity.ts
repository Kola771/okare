import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Unique,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { PointOfSale } from './point-of-sale.entity';

export enum DishStatus {
  PUBLISHED = 'PUBLISHED',
  PENDING = 'PENDING',
}

export enum MealMoment {
  BREAKFAST = 'BREAKFAST',
  LUNCH = 'LUNCH',
  DINNER = 'DINNER',
  ALL_DAY = 'ALL_DAY',
}

/**
 * Table "dishes" — plats proposés par un point de vente.
 * Contrainte unique (posId, slug). Soft delete activé.
 */
@Entity('dishes')
@Unique('UQ_dishes_posId_slug', ['posId', 'slug'])
export class Dish {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  categoryId!: string | null;

  @Column({ type: 'varchar', length: 255 })
  slug!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'int' })
  priceXof!: number;

  @Column(
    isPostgres
      ? { type: 'enum', enum: MealMoment, default: MealMoment.LUNCH }
      : { type: 'varchar', length: 20, default: MealMoment.LUNCH },
  )
  moment!: MealMoment;

  @Column(
    isPostgres
      ? { type: 'enum', enum: DishStatus, default: DishStatus.PUBLISHED }
      : { type: 'varchar', length: 20, default: DishStatus.PUBLISHED },
  )
  status!: DishStatus;

  @Column({ type: 'date', nullable: true })
  soldOutOn!: string | null;

  @Column({ type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ type: 'timestamp', nullable: true })
  publishedAt!: Date | null;

  @Column({ ...DB_UUID_COL })
  createdById!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  updatedById!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date | null;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;
}

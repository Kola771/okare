import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';
import { PointOfSale } from './point-of-sale.entity';

/**
 * Table "response_tests" — tests de réactivité d'un point de vente.
 * Un agent terrain teste le temps de réponse.
 */
@Entity('response_tests')
export class ResponseTest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  posId!: string;

  @Column({ ...DB_UUID_COL })
  agentId!: string;

  @Column({ type: 'timestamp' })
  sentAt!: Date;

  @Column({ type: 'int', nullable: true })
  answeredWithinMin!: number | null;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => PointOfSale, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'posId' })
  pointOfSale!: PointOfSale;
}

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
import { Zone } from './zone.entity';

/**
 * Table "agent_zones" — affectation des agents terrain aux zones.
 * Clé primaire composite (userId, zoneId).
 */
@Entity('agent_zones')
export class AgentZone {
  @PrimaryColumn({ ...DB_UUID_COL })
  userId!: string;

  @PrimaryColumn({ ...DB_UUID_COL })
  zoneId!: string;

  @Column({ ...DB_UUID_COL })
  assignedById!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @ManyToOne(() => Zone, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'zoneId' })
  zone!: Zone;
}

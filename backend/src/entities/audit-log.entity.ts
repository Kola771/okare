import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON, isPostgres } from '../common/db-types';
import { Role } from './user.entity';

/**
 * Table "audit_logs" — journal d'audit des actions utilisateurs.
 * Stocke before/after en JSON pour chaque modification.
 */
@Entity('audit_logs')
@Index('IDX_audit_logs_entity', ['entityType', 'entityId'])
@Index('IDX_audit_logs_actor', ['actorId', 'createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  actorId!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: Role, nullable: true }
      : { type: 'varchar', length: 20, nullable: true },
  )
  actorRole!: Role | null;

  @Column({ type: 'varchar', length: 255 })
  action!: string;

  @Column({ type: 'varchar', length: 255 })
  entityType!: string;

  @Column({ ...DB_UUID_COL })
  entityId!: string;

  @Column({ type: DB_JSON, nullable: true })
  before!: Record<string, unknown> | null;

  @Column({ type: DB_JSON, nullable: true })
  after!: Record<string, unknown> | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  ipHash!: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { DB_UUID_COL, isPostgres } from '../common/db-types';
import { Vendor } from './vendor.entity';

export enum ClaimStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
}

/**
 * Table "claim_requests" — demandes de rattachement vendeur.
 * Code 6 chiffres, valide 72h.
 */
@Entity('claim_requests')
export class ClaimRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column({ ...DB_UUID_COL })
  userId!: string;

  @Column({ type: 'varchar', length: 20 })
  code!: string;

  @Column(
    isPostgres
      ? { type: 'enum', enum: ClaimStatus, default: ClaimStatus.PENDING }
      : { type: 'varchar', length: 20, default: ClaimStatus.PENDING },
  )
  status!: ClaimStatus;

  @Column({ ...DB_UUID_COL, nullable: true })
  reviewedById!: string | null;

  @Column({ type: 'timestamp' })
  expiresAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendorId' })
  vendor!: Vendor;
}

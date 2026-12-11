import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { DB_UUID_COL, DB_JSON, DB_UUID_ARRAY, isPostgres } from '../common/db-types';
import { Vendor } from './vendor.entity';
import { Zone } from './zone.entity';

export enum PosType {
  PARTICULIER = 'PARTICULIER',
  MAQUIS = 'MAQUIS',
  RESTAURANT = 'RESTAURANT',
}

export enum PosStatus {
  PUBLISHED = 'PUBLISHED',
  PENDING = 'PENDING',
  SUSPENDED = 'SUSPENDED',
  ARCHIVED = 'ARCHIVED',
}

export enum HolidayPolicy {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
  UNKNOWN = 'UNKNOWN',
}

/**
 * Table "points_of_sale" — points de vente (restaurants, maquis, particuliers).
 * Soft delete activé. Relations vers Vendor et Zone.
 */
@Entity('points_of_sale')
@Index('IDX_points_of_sale_zone_status', ['zoneId', 'status'])
@Index('IDX_points_of_sale_vendorId', ['vendorId'])
export class PointOfSale {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...DB_UUID_COL })
  vendorId!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  slug!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: PosType }
      : { type: 'varchar', length: 20 },
  )
  type!: PosType;

  @Column(
    isPostgres
      ? { type: 'enum', enum: PosStatus, default: PosStatus.PUBLISHED }
      : { type: 'varchar', length: 20, default: PosStatus.PUBLISHED },
  )
  status!: PosStatus;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @Column({ type: 'varchar', length: 10, unique: true })
  qrCode!: string;

  @Column({ ...DB_UUID_COL })
  zoneId!: string;

  @Column({ ...DB_UUID_COL, nullable: true })
  neighborhoodId!: string | null;

  @Column({ type: 'double precision' })
  locationLat!: number;

  @Column({ type: 'double precision' })
  locationLng!: number;

  @Column({ type: 'int', nullable: true })
  locationAccuracyM!: number | null;

  @Column({ type: 'boolean', default: true })
  hasPublicPlace!: boolean;

  @Column({ type: 'double precision', nullable: true })
  publicPointLat!: number | null;

  @Column({ type: 'double precision', nullable: true })
  publicPointLng!: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  landmark!: string | null;

  @Column({ type: 'varchar', length: 30 })
  whatsappPhone!: string;

  @Column({ type: 'timestamp', nullable: true })
  whatsappVerifiedAt!: Date | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  callPhone!: string | null;

  @Column({ type: DB_JSON })
  openingHours!: Record<string, unknown>;

  @Column({ type: 'timestamp', nullable: true })
  hoursConfirmedAt!: Date | null;

  @Column(
    isPostgres
      ? { type: 'enum', enum: HolidayPolicy, default: HolidayPolicy.UNKNOWN }
      : { type: 'varchar', length: 20, default: HolidayPolicy.UNKNOWN },
  )
  holidayPolicy!: HolidayPolicy;

  @Column({ type: 'boolean', default: true })
  servesOnSite!: boolean;

  @Column({ type: 'boolean', default: true })
  servesTakeaway!: boolean;

  @Column({ type: 'boolean', default: false })
  delivers!: boolean;

  @Column({ ...DB_UUID_ARRAY, default: isPostgres ? '{}' : '[]' })
  deliveryZoneIds!: string[];

  @Column({ type: 'boolean', default: true })
  acceptsCash!: boolean;

  @Column({ type: 'boolean', default: false })
  acceptsMomo!: boolean;

  @Column({ ...DB_UUID_COL, nullable: true })
  coverMediaId!: string | null;

  @Column({ type: 'text', nullable: true })
  vendorOffer!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  identityCheckedAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  kitchenVisitedAt!: Date | null;

  @Column({ type: 'timestamp' })
  consentAt!: Date;

  @Column({ ...DB_UUID_COL })
  consentById!: string;

  @Column({ type: 'timestamp', nullable: true })
  publishedAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  pricesCheckedAt!: Date | null;

  @Column({ type: 'double precision', nullable: true })
  responseRate!: number | null;

  @Column({ type: 'double precision', nullable: true })
  ratingAvg!: number | null;

  @Column({ type: 'int', default: 0 })
  ratingCount!: number;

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

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendorId' })
  vendor!: Vendor;

  @ManyToOne(() => Zone, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'zoneId' })
  zone!: Zone;
}

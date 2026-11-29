import { Entity, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';
import { Zone } from './zone.entity';
import { Subscription } from './subscription.entity';

/**
 * Table "zone_day_slots" — créneaux pub occupés par jour et par zone.
 * Clé composite (zoneId, businessDate, subscriptionId).
 */
@Entity('zone_day_slots')
export class ZoneDaySlot {
  @PrimaryColumn({ ...DB_UUID_COL })
  zoneId!: string;

  @PrimaryColumn({ type: 'date' })
  businessDate!: string;

  @PrimaryColumn({ ...DB_UUID_COL })
  subscriptionId!: string;

  @ManyToOne(() => Zone, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'zoneId' })
  zone!: Zone;

  @ManyToOne(() => Subscription, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subscriptionId' })
  subscription!: Subscription;
}

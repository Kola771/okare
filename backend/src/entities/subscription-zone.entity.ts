import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { DB_UUID_COL } from '../common/db-types';
import { Subscription } from './subscription.entity';
import { Zone } from './zone.entity';

/**
 * Table "subscription_zones" — zones couvertes par un abonnement.
 * Clé composite (subscriptionId, zoneId). Prix par zone.
 */
@Entity('subscription_zones')
export class SubscriptionZone {
  @PrimaryColumn({ ...DB_UUID_COL })
  subscriptionId!: string;

  @PrimaryColumn({ ...DB_UUID_COL })
  zoneId!: string;

  @Column({ type: 'int' })
  priceXof!: number;

  @ManyToOne(() => Subscription, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subscriptionId' })
  subscription!: Subscription;

  @ManyToOne(() => Zone, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'zoneId' })
  zone!: Zone;
}

import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AdPlan } from '@/entities/subscription-order.entity';

/** DTO pour créer un abonnement avec ses zones. La création est transactionnelle. */
export class SubscriptionZoneDto {
  @IsUUID('4')
  zoneId: string;

  @IsInt()
  @Min(0)
  priceXof: number;
}

export class CreateSubscriptionDto {
  @IsUUID('4')
  @IsOptional()
  orderId?: string;

  @IsUUID('4')
  posId: string;

  @IsUUID('4')
  vendorId: string;

  @IsEnum(AdPlan)
  plan: AdPlan;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsInt()
  @Min(1)
  days: number;

  @IsBoolean()
  isMainPos: boolean;

  @IsInt()
  @Min(0)
  baseXof: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  discountPct?: number;

  @IsInt()
  @Min(0)
  totalXof: number;

  @IsBoolean()
  @IsOptional()
  isComplimentary?: boolean;

  @IsString()
  @IsOptional()
  complimentaryReason?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubscriptionZoneDto)
  @IsOptional()
  zones?: SubscriptionZoneDto[];
}

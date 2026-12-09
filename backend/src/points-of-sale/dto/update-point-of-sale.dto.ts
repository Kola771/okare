import {
  IsString,
  IsUUID,
  IsEnum,
  IsNumber,
  IsInt,
  IsBoolean,
  IsOptional,
  IsObject,
  IsArray,
  IsDateString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import {
  PosType,
  PosStatus,
  HolidayPolicy,
} from '@/entities/point-of-sale.entity';

/** DTO pour modifier un point de vente. Tous les champs sont optionnels (mise à jour partielle). */
export class UpdatePointOfSaleDto {
  @IsString()
  @MaxLength(255)
  @IsOptional()
  slug?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(PosType)
  @IsOptional()
  type?: PosType;

  @IsEnum(PosStatus)
  @IsOptional()
  status?: PosStatus;

  @IsUUID('4')
  @IsOptional()
  zoneId?: string;

  @IsUUID('4')
  @IsOptional()
  neighborhoodId?: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  @IsOptional()
  locationLat?: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  @IsOptional()
  locationLng?: number;

  @IsInt()
  @IsOptional()
  locationAccuracyM?: number;

  @IsBoolean()
  @IsOptional()
  hasPublicPlace?: boolean;

  @IsNumber()
  @Min(-90)
  @Max(90)
  @IsOptional()
  publicPointLat?: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  @IsOptional()
  publicPointLng?: number;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  landmark?: string;

  @IsString()
  @MaxLength(30)
  @IsOptional()
  whatsappPhone?: string;

  @IsString()
  @MaxLength(30)
  @IsOptional()
  callPhone?: string;

  @IsObject()
  @IsOptional()
  openingHours?: Record<string, unknown>;

  @IsEnum(HolidayPolicy)
  @IsOptional()
  holidayPolicy?: HolidayPolicy;

  @IsBoolean()
  @IsOptional()
  servesOnSite?: boolean;

  @IsBoolean()
  @IsOptional()
  servesTakeaway?: boolean;

  @IsBoolean()
  @IsOptional()
  delivers?: boolean;

  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  deliveryZoneIds?: string[];

  @IsBoolean()
  @IsOptional()
  acceptsCash?: boolean;

  @IsBoolean()
  @IsOptional()
  acceptsMomo?: boolean;

  @IsUUID('4')
  @IsOptional()
  coverMediaId?: string;

  @IsString()
  @IsOptional()
  vendorOffer?: string;

  @IsDateString()
  @IsOptional()
  pricesCheckedAt?: string;

  @IsDateString()
  @IsOptional()
  hoursConfirmedAt?: string;
}

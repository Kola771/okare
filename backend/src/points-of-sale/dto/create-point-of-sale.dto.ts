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
import { PosType, HolidayPolicy } from '@/entities/point-of-sale.entity';

/** DTO pour créer un point de vente. Inclut la géolocalisation, les horaires, les modes de paiement et le consentement. */
export class CreatePointOfSaleDto {
  /** Obligatoire pour l'équipe ; ignoré pour un vendeur, qui crée toujours sur sa propre fiche. */
  @IsUUID('4', { message: 'Le vendorId doit être un UUID valide.' })
  @IsOptional()
  vendorId?: string;

  /** Base du slug ; par défaut, le nom. Un suffixe est ajouté s'il est déjà pris. */
  @IsString()
  @MaxLength(255)
  @IsOptional()
  slug?: string;

  @IsString()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(PosType, { message: 'Type de point de vente invalide.' })
  type: PosType;

  @IsUUID('4', { message: 'Le zoneId doit être un UUID valide.' })
  zoneId: string;

  @IsUUID('4')
  @IsOptional()
  neighborhoodId?: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  locationLat: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  locationLng: number;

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
  whatsappPhone: string;

  @IsString()
  @MaxLength(30)
  @IsOptional()
  callPhone?: string;

  @IsObject()
  openingHours: Record<string, unknown>;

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
  consentAt: string;
}

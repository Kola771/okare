import {
  IsUUID,
  IsEnum,
  IsString,
  IsInt,
  IsBoolean,
  IsOptional,
  MaxLength,
  Min,
} from 'class-validator';
import { ContactChannel, ContactSource } from '@/entities/contact-event.entity';

/** DTO pour enregistrer un événement de contact (appel WhatsApp ou téléphone). Inclut les snapshots du plat au moment du contact. */
export class CreateContactEventDto {
  @IsUUID('4')
  posId: string;

  @IsUUID('4')
  vendorId: string;

  @IsUUID('4')
  @IsOptional()
  dishId?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  dishNameSnap?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  dishPriceSnap?: number;

  @IsUUID('4')
  @IsOptional()
  dishCategoryId?: string;

  @IsEnum(ContactChannel)
  channel: ContactChannel;

  @IsEnum(ContactSource)
  source: ContactSource;

  @IsUUID('4')
  posZoneId: string;

  @IsUUID('4')
  @IsOptional()
  viewerZoneId?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  deviceId?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  ipHash?: string;

  @IsBoolean()
  @IsOptional()
  isCounted?: boolean;

  @IsString()
  @IsOptional()
  notCountedReason?: string;
}

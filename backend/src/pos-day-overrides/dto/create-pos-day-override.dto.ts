import {
  IsUUID,
  IsDateString,
  IsBoolean,
  IsEnum,
  IsString,
  IsArray,
  IsOptional,
} from 'class-validator';
import { DayStatusSource } from '@/entities/pos-day-override.entity';

/** DTO pour créer une exception d'horaire sur un jour donné (fermeture ou plages modifiées). Unique par (posId, businessDate). */
export class CreatePosDayOverrideDto {
  @IsUUID('4', { message: 'Le posId doit être un UUID valide.' })
  posId: string;

  @IsDateString()
  businessDate: string;

  @IsBoolean()
  isClosed: boolean;

  @IsArray()
  @IsOptional()
  ranges?: Record<string, unknown>[];

  @IsString()
  @IsOptional()
  reason?: string;

  @IsEnum(DayStatusSource, { message: 'Source invalide.' })
  source: DayStatusSource;
}

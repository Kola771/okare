import {
  IsBoolean,
  IsString,
  IsArray,
  IsOptional,
} from 'class-validator';

/** DTO pour modifier une exception d'horaire existante. */
export class UpdatePosDayOverrideDto {
  @IsBoolean()
  @IsOptional()
  isClosed?: boolean;

  @IsArray()
  @IsOptional()
  ranges?: Record<string, unknown>[];

  @IsString()
  @IsOptional()
  reason?: string;
}

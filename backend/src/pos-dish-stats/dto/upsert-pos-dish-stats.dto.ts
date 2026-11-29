import { IsDateString, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

/** DTO pour insérer ou mettre à jour les stats journalières d'un plat. */
export class UpsertPosDishStatsDto {
  @IsUUID('4')
  posId: string;

  @IsUUID('4')
  dishId: string;

  @IsDateString()
  businessDate: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  views?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  contacts?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  confirmed?: number;
}

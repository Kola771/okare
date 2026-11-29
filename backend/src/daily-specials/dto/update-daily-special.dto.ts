import { IsInt, IsOptional, Min } from 'class-validator';

/** DTO pour modifier le prix d'un plat du jour existant. */
export class UpdateDailySpecialDto {
  @IsInt()
  @Min(0)
  @IsOptional()
  priceTodayXof?: number;
}

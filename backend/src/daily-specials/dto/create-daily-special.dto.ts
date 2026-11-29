import {
  IsUUID,
  IsInt,
  IsOptional,
  IsDateString,
  Min,
} from 'class-validator';

/** DTO pour déclarer un plat du jour. Combinaison (posId, dishId, businessDate) unique. priceTodayXof = prix spécial du jour. */
export class CreateDailySpecialDto {
  @IsUUID('4', { message: 'Le posId doit être un UUID valide.' })
  posId: string;

  @IsUUID('4', { message: 'Le dishId doit être un UUID valide.' })
  dishId: string;

  @IsDateString({}, { message: 'La date doit être au format ISO (YYYY-MM-DD).' })
  businessDate: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  priceTodayXof?: number;
}

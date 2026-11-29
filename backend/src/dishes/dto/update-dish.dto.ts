import {
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  IsOptional,
  IsDateString,
  MaxLength,
  Min,
} from 'class-validator';
import { DishStatus, MealMoment } from '@/entities/dish.entity';

/** DTO pour modifier un plat existant. Tous les champs sont optionnels (mise à jour partielle). */
export class UpdateDishDto {
  @IsUUID('4')
  @IsOptional()
  categoryId?: string;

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

  @IsInt()
  @Min(0)
  @IsOptional()
  priceXof?: number;

  @IsEnum(MealMoment)
  @IsOptional()
  moment?: MealMoment;

  @IsEnum(DishStatus)
  @IsOptional()
  status?: DishStatus;

  @IsDateString()
  @IsOptional()
  soldOutOn?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;
}

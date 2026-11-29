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

/** DTO pour créer un plat. Le slug doit être unique par point de vente. priceXof = prix en FCFA. */
export class CreateDishDto {
  @IsUUID('4', { message: 'Le posId doit être un UUID valide.' })
  posId: string;

  @IsUUID('4')
  @IsOptional()
  categoryId?: string;

  @IsString()
  @MaxLength(255)
  slug: string;

  @IsString()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt({ message: 'Le prix doit être un entier.' })
  @Min(0)
  priceXof: number;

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

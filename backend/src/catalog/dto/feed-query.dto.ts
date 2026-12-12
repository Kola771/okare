import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MealMoment } from '@/entities/dish.entity';
import { PosType } from '@/entities/point-of-sale.entity';

/** 'true' / 'false' / '1' / '0' → booléen ; autre valeur laissée telle quelle (rejetée par @IsBoolean). */
const toBool = ({ value }: { value: unknown }) => {
  if (value === 'true' || value === '1' || value === true) return true;
  if (value === 'false' || value === '0' || value === false) return false;
  return value;
};

/** Chaîne vide → undefined (les paramètres vides de l'URL sont ignorés). */
const emptyToUndefined = ({ value }: { value: unknown }) => (value === '' ? undefined : value);

/**
 * Paramètres de GET /catalog/feed — même forme que `FeedQuery` du frontend.
 *
 * zoneId     : zone choisie par le client (obligatoire)
 * lat, lng   : position du client (sinon : centre de la zone)
 * budgetMin, budgetMax : fourchette de prix en FCFA
 * moment     : BREAKFAST | LUNCH | DINNER (les plats ALL_DAY restent toujours visibles)
 * categoryId : catégorie de plat
 * type       : PARTICULIER | MAQUIS | RESTAURANT
 * openNow    : true par défaut ; false = inclure les points fermés
 * q          : texte libre (recherche)
 * bbox       : "ouest,sud,est,nord" (carte)
 * cursor     : curseur renvoyé par la page précédente
 * limit      : taille de page (1–50, défaut 12)
 */
export class FeedQueryDto {
  @IsOptional()
  @IsUUID('all', { message: 'zoneId doit être un UUID.' })
  zoneId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsNumber({}, { message: 'lat doit être un nombre.' })
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsNumber({}, { message: 'lng doit être un nombre.' })
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsInt({ message: 'budgetMin doit être un entier.' })
  @Min(0)
  budgetMin?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsInt({ message: 'budgetMax doit être un entier.' })
  @Min(0)
  budgetMax?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(MealMoment, { message: 'moment invalide.' })
  moment?: MealMoment;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('all', { message: 'categoryId doit être un UUID.' })
  categoryId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(PosType, { message: 'type invalide.' })
  type?: PosType;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean({ message: 'openNow doit valoir true ou false.' })
  openNow?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value !== '' ? value.split(',').map((v) => Number(v)) : value === '' ? undefined : value,
  )
  @IsNumber({}, { each: true, message: 'bbox doit contenir 4 nombres : ouest,sud,est,nord.' })
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  bbox?: [number, number, number, number];

  @IsOptional()
  @Transform(emptyToUndefined)
  @Matches(/^\d+$/, { message: 'cursor invalide.' })
  cursor?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

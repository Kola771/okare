import { Transform, Type } from 'class-transformer';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';

/** Chaîne vide → undefined (les paramètres vides de l'URL sont ignorés). */
const emptyToUndefined = ({ value }: { value: unknown }) => (value === '' ? undefined : value);

/**
 * Position du client, facultative : GET /catalog/pos/:slug?lat=&lng=
 * Sert seulement à calculer la distance affichée ; sans elle, on prend le centre de la zone du point.
 */
export class ViewerQueryDto {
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
}

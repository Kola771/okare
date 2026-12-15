import { IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** DTO pour chercher un point qui existe déjà (même WhatsApp, ou nom proche à moins de 50 m). */
export class CheckDuplicatesDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @IsString()
  @MaxLength(30)
  @IsOptional()
  whatsappPhone?: string;
}

import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';

/** DTO pour que le vendeur modifie sa propre fiche. */
export class UpdateMyVendorDto {
  @IsString()
  @Length(2, 60, { message: 'Nom affiché : 2 à 60 caractères.' })
  @IsOptional()
  displayName?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  contactName?: string;

  @IsEmail({}, { message: 'E-mail invalide.' })
  @IsOptional()
  email?: string;
}

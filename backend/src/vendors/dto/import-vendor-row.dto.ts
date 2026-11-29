import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * DTO représentant une ligne du fichier XLS d'import de vendeurs.
 *
 * Champs attendus dans le fichier :
 * - firstName  : prénom du vendeur
 * - lastName   : nom de famille
 * - phone      : numéro de téléphone (obligatoire)
 * - email      : e-mail du vendeur (optionnel)
 * - consent    : « Oui » ou « Non » — le vendeur a-t-il donné son accord ?
 * - addedBy    : e-mail de la personne qui a amené ce vendeur
 */
export class ImportVendorRowDto {
  @IsString()
  @MaxLength(255)
  firstName: string;

  @IsString()
  @MaxLength(255)
  lastName: string;

  @IsString()
  @MaxLength(30)
  phone: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsBoolean()
  consent: boolean;

  @IsEmail({}, { message: "L'e-mail de la personne ayant ajouté le vendeur n'est pas valide." })
  @IsOptional()
  addedBy?: string;
}

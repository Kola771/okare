import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/** Téléphone béninois au format E.164 : +229 01 XX XX XX XX (même règle que `normalizePhone` du front). */
export const PHONE_E164 = /^\+2290[1-9]\d{8}$/;
export const PHONE_ERROR = 'Numéro invalide : 10 chiffres commençant par 01.';

/**
 * Corps de POST /auth/register.
 * Les règles du mot de passe (8 caractères, 1 majuscule, 1 chiffre, 1 spécial, pas trop courant)
 * sont vérifiées dans AuthService.passwordError, pour renvoyer exactement le message du front.
 */
export class RegisterDto {
  @IsString()
  @Matches(PHONE_E164, { message: PHONE_ERROR })
  phone!: string;

  @IsString()
  @MaxLength(128)
  password!: string;
}

/** Corps de POST /auth/login. */
export class LoginDto {
  @IsString()
  @Matches(PHONE_E164, { message: PHONE_ERROR })
  phone!: string;

  @IsString()
  @MinLength(1, { message: 'Entre ton mot de passe.' })
  @MaxLength(128)
  password!: string;
}

/** Corps de PATCH /auth/me (calqué sur `profileSchema` du front). Chaîne vide pour l'e-mail : efface l'e-mail. */
export class UpdateMeDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: '2 caractères minimum.' })
  @MaxLength(80)
  fullName?: string;

  @IsOptional()
  @ValidateIf((_o, v) => v !== '')
  @IsEmail({}, { message: 'E-mail invalide.' })
  email?: string;

  @IsOptional()
  @IsUUID()
  homeZoneId?: string;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @IsPositive()
  budgetMaxXof?: number | null;

  @IsOptional()
  @IsBoolean()
  notifyFavorites?: boolean;

  @IsOptional()
  @IsBoolean()
  askFollowUp?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyNews?: boolean;
}

/** Corps de POST /auth/forgot-password. */
export class ForgotPasswordDto {
  @IsString()
  @Matches(PHONE_E164, { message: PHONE_ERROR })
  phone!: string;
}

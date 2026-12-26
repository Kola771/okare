import { IsString, Matches } from 'class-validator';

export class ClaimByPhoneDto {
  @IsString()
  @Matches(/^\+?\d{10,15}$/, { message: 'Numéro invalide.' })
  phone: string;
}

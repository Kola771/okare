import { IsUUID, IsString, MaxLength } from 'class-validator';

/** DTO pour créer une demande de rattachement vendeur. Contient le code 6 chiffres et le posId. */
export class CreateClaimRequestDto {
  @IsUUID('4')
  vendorId: string;

  @IsString()
  @MaxLength(20)
  code: string;
}

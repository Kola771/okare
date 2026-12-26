import { IsUUID } from 'class-validator';

export class GenerateClaimCodeDto {
  @IsUUID('4')
  vendorId: string;
}

import { IsEnum } from 'class-validator';
import { ClaimStatus } from '@/entities/claim-request.entity';

/** DTO pour accepter ou refuser une demande de rattachement. */
export class ReviewClaimDto {
  @IsEnum(ClaimStatus, { message: 'Statut invalide (APPROVED ou REJECTED).' })
  status: ClaimStatus;
}

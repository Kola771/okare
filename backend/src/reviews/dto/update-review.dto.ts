import { IsEnum, IsString, IsOptional } from 'class-validator';
import { ReviewStatus } from '@/entities/review.entity';

/** DTO pour modérer un avis (changer le statut, masquer, ou ajouter la réponse du vendeur). */
export class UpdateReviewDto {
  @IsEnum(ReviewStatus)
  @IsOptional()
  status?: ReviewStatus;

  @IsString()
  @IsOptional()
  hiddenReason?: string;

  @IsString()
  @IsOptional()
  vendorReply?: string;
}

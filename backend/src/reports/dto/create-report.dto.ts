import {
  IsUUID,
  IsEnum,
  IsString,
  IsDateString,
  IsOptional,
} from 'class-validator';
import { ReportTarget, ReportReason } from '@/entities/report.entity';

/** DTO pour signaler un contenu (POS, plat, avis ou utilisateur). targetType détermine quel champ ID remplir. */
export class CreateReportDto {
  @IsEnum(ReportTarget)
  targetType: ReportTarget;

  @IsUUID('4')
  @IsOptional()
  posId?: string;

  @IsUUID('4')
  @IsOptional()
  dishId?: string;

  @IsUUID('4')
  @IsOptional()
  reviewId?: string;

  @IsUUID('4')
  @IsOptional()
  targetUserId?: string;

  @IsEnum(ReportReason)
  reason: ReportReason;

  @IsString()
  @IsOptional()
  comment?: string;

  @IsDateString()
  businessDate: string;
}

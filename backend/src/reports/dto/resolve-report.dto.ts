import { IsEnum, IsString, IsOptional } from 'class-validator';
import { ReportStatus } from '@/entities/report.entity';

/** DTO pour résoudre un signalement (accepter ou rejeter). */
export class ResolveReportDto {
  @IsEnum(ReportStatus, { message: 'Statut invalide.' })
  status: ReportStatus;

  @IsString()
  @IsOptional()
  resolution?: string;
}

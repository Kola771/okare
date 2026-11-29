import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { NoticeStatus } from '@/entities/vendor-notice.entity';

/** DTO pour mettre à jour le statut d'un message vendeur (envoyé, échoué…). */
export class UpdateVendorNoticeDto {
  @IsEnum(NoticeStatus)
  @IsOptional()
  status?: NoticeStatus;

  @IsDateString()
  @IsOptional()
  sentAt?: string;

  @IsString()
  @IsOptional()
  error?: string;

  @IsString()
  @IsOptional()
  providerRef?: string;
}

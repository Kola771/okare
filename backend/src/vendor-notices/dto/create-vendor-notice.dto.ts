import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { NoticeChannel } from '@/entities/subscription-launch.entity';
import { NoticeKind } from '@/entities/vendor-notice.entity';

/** DTO pour créer un message à destination d'un vendeur. */
export class CreateVendorNoticeDto {
  @IsUUID('4')
  vendorId: string;

  @IsUUID('4')
  @IsOptional()
  launchId?: string;

  @IsEnum(NoticeKind)
  kind: NoticeKind;

  @IsEnum(NoticeChannel)
  channel: NoticeChannel;

  @IsString()
  body: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  providerRef?: string;
}

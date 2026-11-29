import { IsArray, IsEnum, IsInt, IsString, Min } from 'class-validator';
import { NoticeChannel } from '@/entities/subscription-launch.entity';

/** DTO pour lancer une campagne de notification d'abonnement. */
export class CreateSubscriptionLaunchDto {
  @IsInt()
  @Min(0)
  minVendorAgeDays: number;

  @IsInt()
  @Min(1)
  noticeDays: number;

  @IsArray()
  @IsEnum(NoticeChannel, { each: true })
  channels: NoticeChannel[];

  @IsString()
  messageTemplate: string;
}

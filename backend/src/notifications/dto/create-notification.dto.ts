import {
  IsUUID,
  IsEnum,
  IsString,
  IsObject,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { NotificationType } from '@/entities/notification.entity';

/** DTO pour créer une notification in-app destinée à un utilisateur. */
export class CreateNotificationDto {
  @IsUUID('4')
  userId: string;

  @IsEnum(NotificationType)
  type: NotificationType;

  @IsString()
  @MaxLength(255)
  title: string;

  @IsString()
  body: string;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  link?: string;

  @IsObject()
  @IsOptional()
  data?: Record<string, unknown>;
}

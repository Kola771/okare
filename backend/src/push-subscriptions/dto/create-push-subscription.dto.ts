import { IsString, IsObject, IsOptional } from 'class-validator';

/** DTO pour créer ou mettre à jour un abonnement push (endpoint + clés). */
export class CreatePushSubscriptionDto {
  @IsString()
  endpoint: string;

  @IsObject()
  keys: Record<string, unknown>;

  @IsString()
  @IsOptional()
  userAgent?: string;
}

import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const MODERATION_ACTIONS = ['hold', 'publish', 'suspend', 'reactivate', 'archive'] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** DTO pour changer le statut d'un point (OKARE_SPEC.md 12.7). `reason` est obligatoire pour suspendre. */
export class ModeratePosDto {
  @IsIn(MODERATION_ACTIONS, { message: 'Action invalide.' })
  action: ModerationAction;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  reason?: string;
}

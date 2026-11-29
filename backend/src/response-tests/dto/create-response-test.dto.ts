import { IsUUID, IsDateString, IsInt, IsString, IsOptional, Min } from 'class-validator';

/** DTO pour créer un test de réactivité sur un point de vente. */
export class CreateResponseTestDto {
  @IsUUID('4')
  posId: string;

  @IsDateString()
  sentAt: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  answeredWithinMin?: number;

  @IsString()
  @IsOptional()
  note?: string;
}

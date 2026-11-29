import { IsInt, IsString, IsOptional, Min } from 'class-validator';

/** DTO pour mettre à jour un test de réactivité (résultat, durée). */
export class UpdateResponseTestDto {
  @IsInt()
  @Min(0)
  @IsOptional()
  answeredWithinMin?: number;

  @IsString()
  @IsOptional()
  note?: string;
}

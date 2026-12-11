import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class SetBlockedDto {
  @IsBoolean()
  blocked!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

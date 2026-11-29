import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateFavoriteDto {
  @IsBoolean()
  @IsOptional()
  notifyDaily?: boolean;
}

import { IsBoolean, IsEnum, IsString, MaxLength } from 'class-validator';
import { Role } from '@/entities/user.entity';

/** DTO pour définir ou modifier une permission sur un rôle. */
export class SetPermissionDto {
  @IsEnum(Role)
  role: Role;

  @IsString()
  @MaxLength(255)
  permission: string;

  @IsBoolean()
  granted: boolean;
}

import { IsEnum } from 'class-validator';
import { Role } from '@/entities/user.entity';

export class SetRoleDto {
  @IsEnum(Role)
  role!: Role;
}

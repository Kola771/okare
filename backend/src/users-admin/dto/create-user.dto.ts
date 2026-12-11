import { IsString, IsOptional, IsEnum, MinLength, MaxLength, IsEmail } from 'class-validator';
import { Role } from '@/entities/user.entity';

export class CreateUserDto {
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsEnum(Role)
  role!: Role;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(255)
  password?: string;
}

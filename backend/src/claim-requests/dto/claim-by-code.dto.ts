import { IsString, Length, Matches } from 'class-validator';

export class ClaimByCodeDto {
  @IsString()
  @Length(6, 6, { message: 'Le code doit contenir 6 chiffres.' })
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}

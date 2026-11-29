import { IsUUID, IsInt, IsString, IsOptional, Min, Max } from 'class-validator';

/** DTO pour créer un avis client. rating = 1 à 5 étoiles. contactId lie l'avis à un contact préalable. */
export class CreateReviewDto {
  @IsUUID('4')
  posId: string;

  @IsUUID('4')
  @IsOptional()
  dishId?: string;

  @IsUUID('4')
  contactId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @IsOptional()
  comment?: string;
}

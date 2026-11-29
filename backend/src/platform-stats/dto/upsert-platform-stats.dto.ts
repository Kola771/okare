import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

/** DTO pour insérer ou mettre à jour les stats journalières de la plateforme. */
export class UpsertPlatformStatsDto {
  @IsDateString()
  businessDate: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  uniqueVisitors?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  sessions?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  pageViews?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  newSignups?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  activeVendors?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  totalContacts?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  totalOrders?: number;
}

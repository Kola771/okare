import { IsDateString, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

/** DTO pour insérer ou mettre à jour les stats journalières d'un point de vente. */
export class UpsertPosStatsDto {
  @IsUUID('4')
  posId: string;

  @IsDateString()
  businessDate: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  impressions?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  promotedImpressions?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  views?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  dishViews?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  qrScans?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  whatsappContacts?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  callContacts?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  uniqueClients?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  confirmedOrders?: number;
}

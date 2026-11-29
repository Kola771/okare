import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** DTO pour enregistrer un événement webhook reçu du prestataire de paiement. */
export class CreatePaymentEventDto {
  @IsString()
  @MaxLength(30)
  @IsOptional()
  provider?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  providerEventId?: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @MaxLength(255)
  providerTransactionId: string;

  @IsUUID('4')
  @IsOptional()
  paymentId?: string;

  @IsObject()
  payload: Record<string, unknown>;

  @IsBoolean()
  signatureValid: boolean;
}

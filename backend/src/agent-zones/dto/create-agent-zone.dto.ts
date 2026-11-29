import { IsUUID } from 'class-validator';

/** DTO pour affecter un agent terrain à une zone. Clé composite (userId, zoneId). */
export class CreateAgentZoneDto {
  @IsUUID('4', { message: "L'userId doit être un UUID valide." })
  userId: string;

  @IsUUID('4', { message: 'Le zoneId doit être un UUID valide.' })
  zoneId: string;
}

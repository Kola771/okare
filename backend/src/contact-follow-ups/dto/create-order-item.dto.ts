import { IsUUID, IsString, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { OrderItemOrigin } from '@/entities/contact-order-item.entity';

/** DTO pour ajouter un article commandé à un contact. dishNameSnap = nom du plat figé au moment de la commande. */
export class CreateOrderItemDto {
  @IsUUID('4')
  contactId: string;

  @IsUUID('4')
  @IsOptional()
  dishId?: string;

  @IsString()
  @MaxLength(255)
  dishNameSnap: string;

  @IsUUID('4')
  @IsOptional()
  dishCategoryId?: string;

  @IsEnum(OrderItemOrigin)
  origin: OrderItemOrigin;
}

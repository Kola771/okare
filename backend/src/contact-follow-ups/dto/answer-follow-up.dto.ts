import { IsEnum } from 'class-validator';
import { FollowUpAnswer } from '@/entities/contact-follow-up.entity';

/** DTO pour répondre à un suivi de contact. answer = ORDERED, NOT_ORDERED, IGNORED, etc. */
export class AnswerFollowUpDto {
  @IsEnum(FollowUpAnswer, { message: 'Réponse invalide.' })
  answer: FollowUpAnswer;
}

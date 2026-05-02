import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsObject } from 'class-validator';

export class CreateMessageDto {
  @ApiProperty({
    description: 'Arbitrary JSON payload to send',
    example: { text: 'Hello World', userId: 42 },
  })
  @IsNotEmpty()
  @IsObject()
  payload: Record<string, unknown>;
}

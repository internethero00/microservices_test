import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class SendNotificationDto {
  @ApiProperty({ example: 'uuid-of-the-original-message' })
  @IsString()
  @IsNotEmpty()
  messageId: string;

  @ApiProperty({ example: 'Order #42 has been processed' })
  @IsString()
  @IsNotEmpty()
  text: string;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  @IsString()
  @IsNotEmpty()
  timestamp: string;
}

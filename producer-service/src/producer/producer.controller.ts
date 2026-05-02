import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateMessageDto } from './dto/create-message.dto';
import { ProducerService } from './producer.service';
import { PublishedMessage } from './interfaces/published-message.interface';

@ApiTags('messages')
@Controller('messages')
export class ProducerController {
  constructor(private readonly producerService: ProducerService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish a message to RabbitMQ' })
  @ApiCreatedResponse({ description: 'Message published successfully' })
  send(@Body() dto: CreateMessageDto): Promise<PublishedMessage> {
    return this.producerService.sendMessage(dto);
  }
}

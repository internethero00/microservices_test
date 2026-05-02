import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SendNotificationDto } from './dto/send-notification.dto';
import { TelegramService } from './telegram.service';

@ApiTags('notifications')
@Controller()
export class TelegramController {
  constructor(private readonly telegramService: TelegramService) {}

  @Get('health')
  @ApiOperation({ summary: 'Health check' })
  health() {
    return { status: 'ok', service: 'telegram-service' };
  }

  @Post('notifications/send')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Manually send a Telegram notification' })
  @ApiCreatedResponse({ description: 'Notification sent' })
  async send(@Body() dto: SendNotificationDto): Promise<{ sent: boolean }> {
    await this.telegramService.sendNotification(dto);
    return { sent: true };
  }
}

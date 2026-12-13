import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello() {
    return {
      message: this.appService.getHello(),
      service: 'api',
      status: 'ok',
      health: '/api/v1/health',
    };
  }

  @Get('health')
  getHealth() {
    return { status: 'ok', service: 'api' };
  }
}

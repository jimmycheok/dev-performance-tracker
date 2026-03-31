import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TimeLoggingService } from './time-logging.service';
import { TimeLoggingController } from './time-logging.controller';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'timer-alert',
    }),
  ],
  providers: [TimeLoggingService],
  controllers: [TimeLoggingController],
  exports: [TimeLoggingService],
})
export class TimeLoggingModule {}

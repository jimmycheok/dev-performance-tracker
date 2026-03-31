import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class StartTimerDto {
  @ApiProperty({ example: 'clx...', description: 'Task ID to start timer against' })
  @IsString()
  @IsNotEmpty()
  taskId!: string;
}

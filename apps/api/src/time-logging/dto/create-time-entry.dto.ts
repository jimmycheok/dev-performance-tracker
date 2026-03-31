import { IsString, IsNotEmpty, IsDateString, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTimeEntryDto {
  @ApiProperty({ example: 'clx...', description: 'Task ID' })
  @IsString()
  @IsNotEmpty()
  taskId!: string;

  @ApiProperty({ example: '2026-04-01', description: 'Date of the time entry (ISO date)' })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: '2026-04-01T09:00:00.000Z', description: 'Start time (ISO datetime)' })
  @IsDateString()
  startTime!: string;

  @ApiProperty({ example: '2026-04-01T10:30:00.000Z', description: 'End time (ISO datetime)' })
  @IsDateString()
  endTime!: string;

  @ApiPropertyOptional({ example: 'Fixed auth bug' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isBillable?: boolean;
}

import { IsString, IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class StopTimerDto {
  @ApiPropertyOptional({ example: 'Implemented JWT strategy and refresh token rotation' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isBillable?: boolean;
}

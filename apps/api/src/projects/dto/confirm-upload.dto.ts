import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ConfirmUploadDto {
  @ApiProperty({ example: 'clx...' })
  @IsString()
  documentId!: string;

  @ApiProperty({ example: 'Project Brief.pdf' })
  @IsString()
  name!: string;
}

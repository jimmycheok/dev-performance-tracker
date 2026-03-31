import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum MemberRole {
  LEAD = 'LEAD',
  DEVELOPER = 'DEVELOPER',
}

export class AddMemberDto {
  @ApiProperty({ example: 'clx...' })
  @IsString()
  userId!: string;

  @ApiPropertyOptional({ enum: MemberRole, default: MemberRole.DEVELOPER })
  @IsOptional()
  @IsEnum(MemberRole)
  role?: MemberRole = MemberRole.DEVELOPER;
}

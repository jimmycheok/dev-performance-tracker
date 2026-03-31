import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { renderAsync } from '@react-email/components';
import { ReactElement } from 'react';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly sesClient: SESClient | null;
  private readonly isDevMode: boolean;
  private readonly fromEmail: string;

  constructor(private readonly configService: ConfigService) {
    const nodeEnv = this.configService.get<string>('NODE_ENV');
    this.isDevMode = nodeEnv !== 'production';
    this.fromEmail =
      this.configService.get<string>('SES_FROM_EMAIL') ??
      'noreply@dpt.appbaystudio.com';

    if (!this.isDevMode) {
      this.sesClient = new SESClient({
        region:
          this.configService.get<string>('SES_REGION') ?? 'ap-southeast-1',
        credentials: {
          accessKeyId:
            this.configService.get<string>('SES_ACCESS_KEY') ?? '',
          secretAccessKey:
            this.configService.get<string>('SES_SECRET_KEY') ?? '',
        },
      });
    } else {
      this.sesClient = null;
      this.logger.warn(
        'NODE_ENV is not "production" — EmailService running in dev mode (emails logged to console)',
      );
    }
  }

  async sendEmail(
    to: string,
    subject: string,
    reactEmailTemplate: ReactElement,
  ): Promise<void> {
    const htmlContent = await renderAsync(reactEmailTemplate);

    if (this.isDevMode || !this.sesClient) {
      this.logger.log(
        `[DEV EMAIL] To: ${to}\nSubject: ${subject}\nContent:\n${htmlContent}`,
      );
      return;
    }

    const command = new SendEmailCommand({
      Source: this.fromEmail,
      Destination: {
        ToAddresses: [to],
      },
      Message: {
        Subject: {
          Data: subject,
          Charset: 'UTF-8',
        },
        Body: {
          Html: {
            Data: htmlContent,
            Charset: 'UTF-8',
          },
        },
      },
    });

    await this.sesClient.send(command);
  }
}

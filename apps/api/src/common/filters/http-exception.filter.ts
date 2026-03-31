import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    statusCode: number;
  };
}

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const statusCode = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message: string;
    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse
    ) {
      const msg = (exceptionResponse as Record<string, unknown>)['message'];
      message = Array.isArray(msg) ? msg.join(', ') : String(msg);
    } else {
      message = exception.message;
    }

    const code = HttpStatus[statusCode] ?? 'INTERNAL_SERVER_ERROR';

    const body: ErrorResponse = {
      success: false,
      error: {
        code,
        message,
        statusCode,
      },
    };

    response.status(statusCode).json(body);
  }
}

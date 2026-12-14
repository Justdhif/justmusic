export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string | Record<string, unknown>,
    public readonly errorName: string,
  ) {
    super(typeof message === 'string' ? message : JSON.stringify(message));
    this.name = errorName;
    this.message = typeof message === 'string' ? message : '';
    this.details = typeof message === 'string' ? undefined : message;
  }

  public readonly details?: Record<string, unknown>;
}

export class BadRequestException extends AppError {
  constructor(message: string | Record<string, unknown>) {
    super(400, message, 'Bad Request');
  }
}

export class UnauthorizedException extends AppError {
  constructor(message: string) {
    super(401, message, 'Unauthorized');
  }
}

export class NotFoundException extends AppError {
  constructor(message: string) {
    super(404, message, 'Not Found');
  }
}

export class ConflictException extends AppError {
  constructor(message: string) {
    super(409, message, 'Conflict');
  }
}

export class PayloadTooLargeException extends AppError {
  constructor(message: string) {
    super(413, message, 'Payload Too Large');
  }
}

export class ServiceUnavailableException extends AppError {
  constructor(message: string) {
    super(503, message, 'Service Unavailable');
  }
}

export class BadGatewayException extends AppError {
  constructor(message: string) {
    super(502, message, 'Bad Gateway');
  }
}

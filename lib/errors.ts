// Every failure the app expects is an AppError with an HTTP status and a
// short code. Services throw them, and lib/api-client.ts turns them into an ApiError,
// the same code and message the full app sent as {"error": {"code": "...", "message": "..."}}.

export class AppError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export function badRequest(code: string, message: string): AppError {
  return new AppError(400, code, message);
}

export function unauthorized(code: string, message: string): AppError {
  return new AppError(401, code, message);
}

export function forbidden(code: string, message: string): AppError {
  return new AppError(403, code, message);
}

export function notFound(what: string): AppError {
  return new AppError(404, 'not_found', `${what} was not found.`);
}

/** The request is fine, but the thing it targets is in the wrong state for it. */
export function conflict(code: string, message: string): AppError {
  return new AppError(409, code, message);
}

/** The request is well-formed JSON but a field is missing or wrong. */
export function invalid(code: string, message: string): AppError {
  return new AppError(422, code, message);
}

export interface ErrorBody {
  error: { code: string; message: string };
}

/** Maps anything thrown to a status and a JSON body. Unknown errors become a plain 500. */
export function toErrorResponse(err: unknown): { status: number; body: ErrorBody } {
  if (err instanceof AppError) {
    return { status: err.status, body: { error: { code: err.code, message: err.message } } };
  }
  return {
    status: 500,
    body: { error: { code: 'internal_error', message: 'Something went wrong on the server.' } },
  };
}

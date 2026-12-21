export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const unauthorized = () => new HttpError(401, "Please log in again.");
export const forbidden = (message = "You don't have access to that.") =>
  new HttpError(403, message);
export const notFound = (message = "We couldn't find that.") => new HttpError(404, message);

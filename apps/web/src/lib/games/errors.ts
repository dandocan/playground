export type GamesApiErrorKind =
  // 409: the client's view is out of date (finished, a repeated guess number, or a repeated game).
  // Refetch the state instead of reporting an error.
  | "conflict"
  // 503: there is no puzzle today (the catalogue has not been imported).
  | "unavailable"
  // 400: the request was rejected; a bug or a stale client.
  | "bad-request"
  // Any other error status from the server.
  | "server"
  // The request never got an answer (offline, the server is down).
  | "network"
  // The server answered with something that is not the expected JSON.
  | "invalid-response";

export class GamesApiError extends Error {
  readonly kind: GamesApiErrorKind;
  readonly status?: number;

  constructor(kind: GamesApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = "GamesApiError";
    this.kind = kind;
    this.status = status;
  }
}

// A request cancelled through its AbortSignal. Callers ignore these: they happen when the user
// types another letter or leaves the page.
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function isGamesApiError(
  error: unknown,
  kind?: GamesApiErrorKind,
): error is GamesApiError {
  return error instanceof GamesApiError && (kind === undefined || error.kind === kind);
}

// Worth trying again, because the service may recover. Every other failure would come out the
// same way, so retrying it only delays the message.
export function isRetryableError(error: unknown): boolean {
  return isGamesApiError(error, "network") || isGamesApiError(error, "server");
}

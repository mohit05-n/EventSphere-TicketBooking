import { ApiErrorBody } from '../types/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let inMemoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setApiToken(token: string | null): void {
  inMemoryToken = token;
}

export function getApiToken(): string | null {
  return inMemoryToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? ((await response.json()) as unknown) : null;

  if (!response.ok) {
    if (response.status === 401 && inMemoryToken && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const errBody = body as Partial<ApiErrorBody> | null;
    const code = errBody?.error?.code || 'REQUEST_FAILED';
    const message = errBody?.error?.message || `Request failed with status ${response.status}`;
    throw new ApiError(response.status, code, message, errBody?.error?.details);
  }

  return body as T;
}

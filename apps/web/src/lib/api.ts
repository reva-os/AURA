export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code = 'API_ERROR',
  ) {
    super(message);
  }
}

export async function parseApiResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as T | { error?: { code?: string; message?: string } };
  if (!response.ok) {
    const error =
      'error' in (payload as object)
        ? (payload as { error?: { code?: string; message?: string } }).error
        : undefined;
    throw new ApiError(
      error?.message ?? 'The request could not be completed.',
      response.status,
      error?.code,
    );
  }
  return payload as T;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly details?: Record<string, unknown>;
  public readonly requestId?: string;

  constructor(
    message: string,
    status: number,
    options?: {
      code?: string;
      details?: Record<string, unknown>;
      requestId?: string;
    }
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = options?.code;
    this.details = options?.details;
    this.requestId = options?.requestId;
  }
}

class APIService {
  private baseUrl: string;
  constructor() {
    this.baseUrl = "/api/v1";
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = endpoint.startsWith(this.baseUrl)
      ? endpoint
      : endpoint.startsWith("/")
        ? endpoint
        : `${this.baseUrl}/${endpoint}`;

    const headers = { ...options.headers } as Record<string, string>;

    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    let payload: Record<string, unknown> | null = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || (payload && payload.success === false)) {
      const errObj =
        payload && typeof payload.error === "object" && payload.error !== null
          ? (payload.error as {
              code?: string;
              message?: string;
              details?: Record<string, unknown>;
              requestId?: string;
            })
          : undefined;

      const message =
        errObj?.message ||
        (typeof payload?.error === "string" ? payload.error : undefined) ||
        (typeof payload?.message === "string" ? payload.message : undefined) ||
        `API request failed: ${response.statusText}`;

      throw new ApiClientError(message, response.status, {
        code: errObj?.code,
        details: errObj?.details,
        requestId: errObj?.requestId,
      });
    }

    if(payload === null) {
      throw new ApiClientError('No payload received', response.status, {
        code: 'NO_PAYLOAD',
        details: {
          url,
          method: options.method,
        },
      })
    }

    return (payload.data) as T;
  }

  async get<T>(
    endpoint: string,
    params?: URLSearchParams,
    options?: RequestInit
  ): Promise<T> {
    let url = `${this.baseUrl}/${endpoint}`;
    if (params) {
      url += `?${params.toString()}`;
    }
    return this.request<T>(url, { ...options, method: "GET" });
  }

  async post<T>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit
  ): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(`${this.baseUrl}/${endpoint}`, {
      ...options,
      method: "POST",
      body: isFormData ? data : JSON.stringify(data),
    });
  }

  async put<T>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit
  ): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(`${this.baseUrl}/${endpoint}`, {
      ...options,
      method: "PUT",
      body: isFormData ? data : JSON.stringify(data),
    });
  }

  async delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return this.request<T>(`${this.baseUrl}/${endpoint}`, {
      ...options,
      method: "DELETE",
    });
  }
}

export const api = new APIService();

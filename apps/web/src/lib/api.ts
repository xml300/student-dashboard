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
  private refreshing: Promise<boolean> | null = null;

  constructor() {
    this.baseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";
  }

  private async tryRefresh(): Promise<boolean> {
    if (!this.refreshing) {
      this.refreshing = fetch(`${this.baseUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      })
        .then((r) => r.ok)
        .catch(() => false)
        .finally(() => {
          this.refreshing = null;
        });
    }
    return this.refreshing;
  }

  private buildUrl(endpoint: string): string {
    if (endpoint.startsWith(this.baseUrl) || endpoint.startsWith("/api/")) {
      return endpoint;
    }
    if (endpoint.startsWith("/")) {
      return `${this.baseUrl}${endpoint}`;
    }
    return `${this.baseUrl}/${endpoint}`;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    allowRefresh = true
  ): Promise<T> {
    const url = this.buildUrl(endpoint);
    const headers = { ...options.headers } as Record<string, string>;

    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, {
      ...options,
      credentials: "include",
      headers,
    });

    if (
      response.status === 401 &&
      allowRefresh &&
      !url.includes("/auth/login") &&
      !url.includes("/auth/signup") &&
      !url.includes("/auth/refresh")
    ) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.request<T>(endpoint, options, false);
      }
    }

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

    if (payload === null) {
      throw new ApiClientError("No payload received", response.status, {
        code: "NO_PAYLOAD",
        details: { url, method: options.method },
      });
    }

    return payload.data as T;
  }

  async get<T>(
    endpoint: string,
    params?: URLSearchParams,
    options?: RequestInit
  ): Promise<T> {
    let url = this.buildUrl(endpoint);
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
    return this.request<T>(endpoint, {
      ...options,
      method: "POST",
      body:
        data === undefined
          ? undefined
          : isFormData
            ? data
            : JSON.stringify(data),
    });
  }

  async put<T>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async patch<T>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async delete<T>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "DELETE",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }
}

export const api = new APIService();

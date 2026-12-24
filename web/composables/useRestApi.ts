import { $fetch, type FetchOptions } from "ofetch";
import type { ListQuery, ListResult } from "~/types";
import { HR_API_ROUTES, resolveHrApi } from "~/utils/apiRoutes";
import { extractApiMessage } from "~/utils/apiError";
import {
  adaptApiEnumFields,
  filterRealApiQuery,
  normalizeApiList,
  normalizeRealEmployee,
  pickApiWriteFields,
} from "~/utils/apiAdapters";

type ApiListOptions<T> = Partial<ListQuery> & {
  sort?: string;
  sortDirection?: "asc" | "desc";
  filter?: Record<string, string | number | boolean | null | undefined>;
  filters?: Record<string, string | number | boolean | null | undefined>;
  offset?: number;
  limit?: number;
  sortBy?: string;
};

function listQuery<T>(options: ApiListOptions<T> = {}, realApi = false) {
  const pageSize = options.pageSize ?? options.limit;
  const page =
    options.page ?? (pageSize && options.offset !== undefined ? Math.floor(options.offset / pageSize) + 1 : undefined);
  const query: Record<string, string | number> = {};

  if (page !== undefined) query.page = page;
  if (pageSize !== undefined) query[realApi ? "limit" : "pageSize"] = pageSize;
  if (options.search?.trim()) query.search = options.search.trim();
  const sort = options.sort ?? options.sortBy;
  if (sort) query.sort = String(sort);
  if (options.sortDirection) query.sortDirection = options.sortDirection;

  for (const [key, value] of Object.entries({ ...options.filter, ...options.filters })) {
    if (value !== undefined && value !== null) query[key] = String(value);
  }
  return query;
}

export function useRestApi<T>(path: string) {
  const config = useRuntimeConfig();
  const route = HR_API_ROUTES[path];
  const hrApi = resolveHrApi(path, String(config.public.hrApiModules ?? ""), String(config.public.hrApiBase ?? ""));
  const url = hrApi.real ? hrApi.url : `${String(config.public.apiBase ?? "").replace(/\/$/, "")}/api/${path}`;
  const auth = useAuthStore();
  const notify = useNotify();
  const { t } = useI18n();
  const realEmployeeApi = hrApi.real && path === "employees";

  function normalizeResponse<TResult>(value: TResult): TResult {
    if (!hrApi.real) return value;
    return realEmployeeApi ? normalizeRealEmployee(value) : adaptApiEnumFields(value, "toUi");
  }

  function prepareWriteBody(value: object): object {
    if (!hrApi.real) return value;
    const body = route?.writeFields ? pickApiWriteFields(value, route.writeFields) : value;
    return adaptApiEnumFields(body, "toApi");
  }

  function prepareApiBody<TBody extends Record<string, unknown>>(
    body: TBody | undefined,
  ): TBody | undefined {
    return adaptApiEnumFields(body, "toApi", hrApi.real);
  }

  function prepareApiQuery(query?: Record<string, string | number>): Record<string, string | number> | undefined {
    return adaptApiEnumFields(query, "toApi", hrApi.real);
  }

  function getRequestPath(request: RequestInfo | URL): string {
    try {
      const base = import.meta.client ? window.location.origin : "http://localhost";
      return new URL(String(request), base).pathname;
    } catch {
      return `/api/${path}`;
    }
  }

  const request = $fetch.create({
    onRequest({ options }) {
      const headers = new Headers(options.headers);
      if (auth.token) headers.set("Authorization", `Bearer ${auth.token}`);
      options.headers = headers;
    },
    async onResponseError({ request: requestUrl, options, response }) {
      const method = String(options.method ?? "GET").toUpperCase();
      const pathname = getRequestPath(requestUrl);
      const isMutation = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
      if (response.status === 401) return;
      if (!import.meta.client || !isMutation) return;

      const apiMessage = extractApiMessage(response._data);
      const message =
        response.status === 422
          ? (apiMessage ?? t("toast.validationFailed"))
          : hrApi.real && response.status === 400
            ? (apiMessage ?? t("toast.validationFailed"))
            : hrApi.real && response.status === 409
              ? (apiMessage ?? t("toast.requestFailed"))
              : response.status === 403
                ? t("toast.permissionDenied")
                : response.status === 404
                  ? t("toast.notFound")
                  : response.status === 500
                    ? t("toast.serverError")
                    : (apiMessage ?? t("toast.requestFailed"));
      notify.error(message, undefined, `api-error:${method}:${pathname}`);
    },
  });

  async function handleUnauthorized(requestUrl: string, method: string) {
    const pathname = getRequestPath(requestUrl);
    const isMutation = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
    auth.clearSession();
    if (import.meta.client) {
      if (isMutation) notify.error(t("toast.sessionExpired"), undefined, `api-error:${method}:${pathname}`);
      if (useRoute().path !== "/login") await navigateTo("/login");
    }
  }

  function isUnauthorizedError(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      (("statusCode" in error && error.statusCode === 401) || ("status" in error && error.status === 401))
    );
  }

  async function requestWithAuth<TResult>(requestUrl: string, options?: FetchOptions<"json">): Promise<TResult> {
    try {
      return await request<TResult>(requestUrl, options);
    } catch (error) {
      if (!isUnauthorizedError(error)) throw error;

      const method = String(options?.method ?? "GET").toUpperCase();
      const pathname = getRequestPath(requestUrl);
      const isAuthEndpoint = /(?:^|\/)auth(?:\/|$)/.test(pathname);
      if (auth.session?.refreshToken && !isAuthEndpoint) {
        const refreshed = await auth.refreshTokens();
        if (refreshed) {
          try {
            return await request<TResult>(requestUrl, options);
          } catch (retryError) {
            if (isUnauthorizedError(retryError)) await handleUnauthorized(requestUrl, method);
            throw retryError;
          }
        }
      }

      await handleUnauthorized(requestUrl, method);
      throw error;
    }
  }

  return {
    async list(options?: ApiListOptions<T>): Promise<ListResult<T>> {
      const query = listQuery(options, hrApi.real);
      const apiQuery = hrApi.real ? filterRealApiQuery(query, route?.queryParams ?? []) : query;
      const response = await requestWithAuth<unknown>(url, { query: apiQuery });
      if (!hrApi.real) return response as ListResult<T>;
      return normalizeApiList<T>(
        response,
        route?.listKey,
        typeof apiQuery.page === "number" ? apiQuery.page : 1,
        typeof apiQuery.limit === "number" ? apiQuery.limit : 20,
        normalizeResponse,
      );
    },
    fetch<TResult>(query?: Record<string, string | number>): Promise<TResult> {
      return requestWithAuth<TResult>(url, { query: prepareApiQuery(query) }).then(normalizeResponse);
    },
    async get(id: string): Promise<T | null> {
      const requestUrl: string = `${url}/${encodeURIComponent(id)}`;
      try {
        const result = await requestWithAuth<T | null>(requestUrl);
        return result === null ? null : normalizeResponse(result);
      } catch (error) {
        if (typeof error === "object" && error !== null && "statusCode" in error && error.statusCode === 404)
          return null;
        throw error;
      }
    },
    create<TResult = T, TBody extends object = Omit<T, "id" | "createdAt" | "updatedAt" | "deletedAt">>(
      record: TBody,
    ): Promise<TResult> {
      const requestUrl: string = url;
      return requestWithAuth<TResult>(requestUrl, { method: "POST", body: prepareWriteBody(record) }).then((result) =>
        normalizeResponse(result),
      );
    },
    update(id: string, changes: Partial<Omit<T, "id" | "createdAt" | "updatedAt" | "deletedAt">>): Promise<T> {
      const requestUrl: string = `${url}/${encodeURIComponent(id)}`;
      return requestWithAuth<T>(requestUrl, {
        method: hrApi.real ? "PUT" : "PATCH",
        body: prepareWriteBody(changes),
      }).then((result) => normalizeResponse(result));
    },
    remove(id: string): Promise<void> {
      return requestWithAuth<void>(`${url}/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
    getById(id: string) {
      return this.get(id);
    },
    delete(id: string) {
      return this.remove(id);
    },
    removeByKey(...keys: string[]): Promise<void> {
      return requestWithAuth<void>(`${url}/${keys.map((key) => encodeURIComponent(key)).join("/")}`, {
        method: "DELETE",
      });
    },
    action<TResult, TBody extends Record<string, unknown> = Record<string, unknown>>(
      id: string,
      action: string,
      body?: TBody,
    ): Promise<TResult> {
      return requestWithAuth<TResult>(`${url}/${encodeURIComponent(id)}/${action}`, {
        method: hrApi.real ? (route?.actionMethods?.[action] ?? "POST") : "POST",
        body: prepareApiBody(body),
      }).then((result) => normalizeResponse(result));
    },
    uploadFile<TResult>(id: string, action: string, file: File): Promise<TResult> {
      const body = new FormData();
      body.append("photo", file);
      return requestWithAuth<TResult>(`${url}/${encodeURIComponent(id)}/${action}`, {
        method: "POST",
        body,
      }).then((result) => normalizeResponse(result));
    },
    deleteAction<TResult>(id: string, action: string): Promise<TResult> {
      return requestWithAuth<TResult>(`${url}/${encodeURIComponent(id)}/${action}`, { method: "DELETE" }).then(
        (result) => normalizeResponse(result),
      );
    },
    post<TResult, TBody extends Record<string, unknown> = Record<string, unknown>>(
      action: string,
      body?: TBody,
    ): Promise<TResult> {
      return requestWithAuth<TResult>(`${url}/${action}`, {
        method: "POST",
        body: prepareApiBody(body),
      }).then((result) => normalizeResponse(result));
    },
  };
}

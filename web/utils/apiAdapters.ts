import type { ListResult } from "~/types";

type ApiEnumDirection = "toApi" | "toUi";
type ApiEnumField = "status" | "gender" | "method";

const API_ENUM_VALUES: Record<ApiEnumField, ReadonlySet<string>> = {
  status: new Set([
    "ACTIVE",
    "INACTIVE",
    "ON_LEAVE",
    "TERMINATED",
    "PENDING",
    "APPROVED",
    "REJECTED",
    "CANCELLED",
    "PRESENT",
    "LATE",
    "ABSENT",
    "CORRECTED",
  ]),
  gender: new Set(["MALE", "FEMALE", "OTHER"]),
  method: new Set(["WEB", "MOBILE", "BIOMETRIC", "MANUAL"]),
};

function isApiEnumField(key: string): key is ApiEnumField {
  return key === "status" || key === "gender" || key === "method";
}

function adaptEnumValue(key: ApiEnumField, value: unknown, direction: ApiEnumDirection): unknown {
  if (typeof value !== "string") return value;
  const apiValue = value.toUpperCase();
  if (!API_ENUM_VALUES[key].has(apiValue)) return value;
  return direction === "toApi" ? apiValue : apiValue.toLowerCase();
}

export function adaptApiEnumFields<T>(value: T, direction: ApiEnumDirection, enabled = true): T {
  if (!enabled) return value;
  if (Array.isArray(value)) {
    return value.map(item => adaptApiEnumFields(item, direction)) as T;
  }
  if (typeof value !== "object" || value === null || value instanceof Date) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      isApiEnumField(key)
        ? adaptEnumValue(key, child, direction)
        : adaptApiEnumFields(child, direction),
    ]),
  ) as T;
}

export function filterRealApiQuery(
  query: Record<string, string | number>,
  allowedParams: string[],
): Record<string, string | number> {
  const filtered = Object.fromEntries(Object.entries(query).filter(([key]) => allowedParams.includes(key)));
  return adaptApiEnumFields(filtered, "toApi");
}

export function pickApiWriteFields(value: object, allowedFields: string[]): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([key, item]) => allowedFields.includes(key) && item !== undefined),
  );
}

export function normalizeRealEmployee<T>(value: T): T {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("The employees API returned an invalid employee.");
  }

  const employee = adaptApiEnumFields(value, "toUi") as Record<string, unknown>;
  return {
    ...employee,
    photoPath: employee.photoPath ?? null,
  } as T;
}

export function normalizeApiList<T>(
  response: unknown,
  listKey: string | undefined,
  page = 1,
  pageSize = 20,
  normalizeItem?: (item: T) => T,
): ListResult<T> {
  let items: T[];
  let total = 0;
  let resultPage = page;
  let resultPageSize = pageSize;

  if (Array.isArray(response)) {
    items = response as T[];
    total = items.length;
    resultPage = 1;
    resultPageSize = items.length;
  } else if (typeof response === "object" && response !== null) {
    const data = response as Record<string, unknown>;
    const responseItems = Array.isArray(data.items)
      ? data.items
      : listKey && Array.isArray(data[listKey])
        ? data[listKey]
        : null;
        console.log('bad list response', listKey, response)
    if (!responseItems) throw new Error("The API returned an invalid list response.");
    items = responseItems as T[];
    total = typeof data.total === "number" ? data.total : items.length;
    resultPage = typeof data.page === "number" ? data.page : page;
    resultPageSize =
      typeof data.pageSize === "number" ? data.pageSize : typeof data.limit === "number" ? data.limit : pageSize;
  } else {
    throw new Error("The API returned an invalid list response.");
  }

  return {
    items: normalizeItem ? items.map(normalizeItem) : items,
    total,
    page: resultPage,
    pageSize: resultPageSize,
  };
}

import type { ListResult } from '~/types'

export function filterRealApiQuery(
  query: Record<string, string | number>,
  allowedParams: string[],
): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(query).filter(([key]) => allowedParams.includes(key)),
  )
}

export function pickApiWriteFields(
  value: object,
  allowedFields: string[],
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([key, item]) => allowedFields.includes(key) && item !== undefined),
  )
}

export function normalizeRealEmployee<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('The employees API returned an invalid employee.')
  }
  return { ...value, photoPath: (value as Record<string, unknown>).photoPath ?? null } as T
}

export function normalizeApiList<T>(
  response: unknown,
  listKey: string | undefined,
  page = 1,
  pageSize = 20,
  normalizeItem?: (item: T) => T,
): ListResult<T> {
  let items: T[]
  let total = 0
  let resultPage = page
  let resultPageSize = pageSize

  if (Array.isArray(response)) {
    items = response as T[]
    total = items.length
    resultPage = 1
    resultPageSize = items.length
  } else if (typeof response === 'object' && response !== null) {
    const data = response as Record<string, unknown>
    const responseItems = Array.isArray(data.items)
      ? data.items
      : listKey && Array.isArray(data[listKey])
        ? data[listKey]
        : null
    if (!responseItems) throw new Error('The API returned an invalid list response.')
    items = responseItems as T[]
    total = typeof data.total === 'number' ? data.total : items.length
    resultPage = typeof data.page === 'number' ? data.page : page
    resultPageSize = typeof data.pageSize === 'number'
      ? data.pageSize
      : typeof data.limit === 'number'
        ? data.limit
        : pageSize
  } else {
    throw new Error('The API returned an invalid list response.')
  }

  return {
    items: normalizeItem ? items.map(normalizeItem) : items,
    total,
    page: resultPage,
    pageSize: resultPageSize,
  }
}

import type { CreateLeaveRequest, LeaveBalance, LeaveRequest, LeaveType, ListResult } from '~/types'
import { useRestApi } from './useRestApi'
import { isRealApi } from './useRealApi'

export function useLeave() {
  const realApi = isRealApi('leave')
  const types = useRestApi<LeaveType>('leave-types')
  const balances = useRestApi<LeaveBalance>('leave-balances')
  const balanceSummaries = useRestApi<LeaveBalance>('leave-balance-summaries')
  const requestApi = useRestApi<LeaveRequest>('leave-requests')
  const myRequests = useRestApi<LeaveRequest>('leave-my-requests')

  async function allPages(
    list: typeof requestApi,
    options: Parameters<typeof requestApi.list>[0],
  ): Promise<ListResult<LeaveRequest>> {
    const items: LeaveRequest[] = []
    let page = 1
    let result: ListResult<LeaveRequest>
    do {
      result = await list.list({ ...options, page, limit: 100 })
      items.push(...result.items)
      page += 1
    } while (result.items.length > 0 && (page - 1) * 100 < result.total)
    return { ...result, items, total: items.length }
  }

  const requests = {
    ...requestApi,
    list(options?: Parameters<typeof requestApi.list>[0]) {
      return realApi
        ? allPages(requestApi, options ?? {})
        : requestApi.list(options)
    },
  }

  function listRequests(options?: Parameters<typeof requestApi.list>[0]) {
    return realApi
      ? allPages(requestApi, options ?? {})
      : requestApi.list(options)
  }

  return {
    types,
    balances,
    balanceSummaries,
    requests,
    listRequests,
    async listMyBalances(year: number, employeeId: string) {
      return realApi
        ? balanceSummaries.list({ filters: { year } })
        : balanceSummaries.list({ filters: { year, employeeId } })
    },
    async listMyRequests(employeeId: string) {
      if (realApi) return allPages(myRequests, {})
      return requests.list({ filters: { employeeId } })
    },
    createRequest(
      apiRequest: CreateLeaveRequest,
      mockRequest: Omit<LeaveRequest, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'days'> & { days?: number },
    ) {
      return realApi
        ? requestApi.create<LeaveRequest, CreateLeaveRequest>(apiRequest)
        : requestApi.create(mockRequest)
    },
    approve: (id: string, comment?: string) => requestApi.action<LeaveRequest>(
      id,
      'approve',
      realApi || !comment ? undefined : { comment },
    ),
    reject: (id: string, reason: string) => requestApi.action<LeaveRequest>(
      id,
      'reject',
      realApi ? { reason } : { comment: reason },
    ),
    cancel: (id: string) => requestApi.action<LeaveRequest>(id, 'cancel'),
  }
}

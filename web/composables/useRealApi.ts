import type { HrApiModule } from '~/utils/apiRoutes'

export function isRealApi(module: HrApiModule): boolean {
  const config = useRuntimeConfig()
  return String(config.public.hrApiModules ?? '')
    .split(',')
    .some(enabledModule => enabledModule.trim().toLowerCase() === module)
}

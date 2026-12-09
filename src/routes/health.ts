import responseHealth from '../response/responseHealth'

// app/api/health/route.ts
export const GET = (req: Request) => responseHealth(req)

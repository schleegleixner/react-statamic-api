import responseAuth from '../response/responseAuth'

// app/api/auth/route.ts
export const POST = (req: Request) => responseAuth(req)

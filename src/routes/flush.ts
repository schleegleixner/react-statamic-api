import responseFlush, { OPTIONS } from '../response/responseFlush'

// app/api/flush/route.ts
export const POST = (req: Request) => responseFlush(req)

/** @deprecated Flush with POST. GET only works with `?secret=` and goes away in 2.0. */
export const GET = POST

export { OPTIONS }

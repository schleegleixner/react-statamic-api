import { OPTIONS } from '../response/responseFlush';
export declare const POST: (req: Request) => Promise<Response>;
/** @deprecated Flush with POST. GET only works with `?secret=` and goes away in 2.0. */
export declare const GET: (req: Request) => Promise<Response>;
export { OPTIONS };

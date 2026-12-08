var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import getProcessedImageData from '../server/getProcessedImageData';
import { isSafeSegment, isSafeSiteId } from '../utils/filesystem';
import { isRequestAuthorized, unauthorized } from '../utils/auth';
const max_dimension = 4096;
// parse a numeric query parameter and keep it within sane bounds
function clampParam(value, min, max) {
    const parsed = Math.round(Number(value));
    if (value === null || value === '' || !Number.isFinite(parsed)) {
        return undefined;
    }
    return Math.min(Math.max(parsed, min), max);
}
export default function responseImage(name, req, sharp) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        const { searchParams } = new URL(req.url);
        const site_id = searchParams.get('site_id') || 'default';
        const width = (_a = clampParam(searchParams.get('w'), 1, max_dimension)) !== null && _a !== void 0 ? _a : 1200;
        const height = clampParam(searchParams.get('h'), 1, max_dimension);
        const quality = (_b = clampParam(searchParams.get('q'), 1, 100)) !== null && _b !== void 0 ? _b : 75;
        const file_name = Array.isArray(name)
            ? ((_c = name[0]) !== null && _c !== void 0 ? _c : null)
            : name; // ensure name is string
        if (!isSafeSegment(file_name) || !isSafeSiteId(site_id)) {
            return new Response(null, {
                status: 404,
            });
        }
        if (!isRequestAuthorized(req, site_id)) {
            return unauthorized();
        }
        const result = yield getProcessedImageData(site_id, sharp, file_name, width, height, quality);
        if (!result) {
            return new Response(null, {
                status: 404,
            });
        }
        const mime_type = yield sharp(result)
            .metadata()
            .then((m) => { var _a; return (_a = m.format) !== null && _a !== void 0 ? _a : 'jpeg'; });
        return new Response(new Uint8Array(result), {
            status: 200,
            headers: {
                'X-Cache': 'MISS',
                'Content-Type': 'image/' + mime_type,
                'Cache-Control': 'public, max-age=31536000, immutable',
            },
        });
    });
}

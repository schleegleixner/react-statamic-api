var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { fetchJSON, getCMSEndpoint } from '../utils/api';
// Interface level this library speaks with sdd-statamic-core. A plain
// integer both sides carry, so neither has to know the other's version:
//   1  the app downloads every source file and parses it itself
//   2  the CMS delivers the parsed rows as JSON (addon from 2.0.0)
export const API_LEVEL = 2;
// Why this library can't flush against the configured CMS, or null when
// both sides fit. Asked before every flush, so an incompatible CMS never
// replaces a working cache.
export function checkCmsApi() {
    return __awaiter(this, void 0, void 0, function* () {
        const contract = yield fetchJSON(`${getCMSEndpoint()}version`, {
            silentNotFound: true,
        });
        const api = Number(contract === null || contract === void 0 ? void 0 : contract.api);
        if (!Number.isFinite(api) || api < API_LEVEL) {
            return `The CMS does not deliver source data as JSON (interface level ${Number.isFinite(api) ? api : 1}, required: ${API_LEVEL}). Update sdd-statamic-core to 2.0.0 or newer, or check that the CMS is reachable.`;
        }
        const min_client_api = Number(contract === null || contract === void 0 ? void 0 : contract.min_client_api);
        if (Number.isFinite(min_client_api) && min_client_api > API_LEVEL) {
            return `The CMS requires interface level ${min_client_api}, this app speaks ${API_LEVEL}. Update react-statamic-api.`;
        }
        return null;
    });
}

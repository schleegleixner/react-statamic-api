var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import sharp from 'sharp';
import responseIcon from '../response/responseIcon';
import { getRouteParam } from './params';
/**
 * Handler for app/api/icon/[id]/route.ts. The icons are the app's own:
 *
 *   export const GET = createIconRoute(iconMap, Placeholder)
 */
export function createIconRoute(icons, fallback) {
    return (req, context) => __awaiter(this, void 0, void 0, function* () {
        return responseIcon(yield getRouteParam(context), req, sharp, icons, fallback);
    });
}

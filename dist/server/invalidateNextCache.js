var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
export const cache_tags = ['cached_data', 'cached_files'];
// Drop everything Next has cached from the file cache. Loaded on demand:
// `next/cache` only exists inside a running Next server, the CLI has none.
export default function invalidateNextCache() {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const { revalidatePath, revalidateTag } = yield import('next/cache');
            cache_tags.forEach(tag => revalidateTag(tag, { expire: 0 }));
            revalidatePath('/', 'layout');
            return true;
        }
        catch (error) {
            // eslint-disable-next-line no-console
            console.error('🚫 Could not invalidate the Next.js cache:', error);
            return false;
        }
    });
}

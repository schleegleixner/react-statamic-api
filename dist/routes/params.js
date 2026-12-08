var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
// Value of the route's dynamic segment, whatever the folder is called
// (`[id]`, `[name]`, ...). Catch-all segments yield their first part.
export function getRouteParam(context) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        const [value] = Object.values(yield context.params);
        return (_a = (Array.isArray(value) ? value[0] : value)) !== null && _a !== void 0 ? _a : '';
    });
}

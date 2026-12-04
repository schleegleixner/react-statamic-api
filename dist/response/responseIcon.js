var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
const DEFAULT_SIZE = 320;
const DEFAULT_BG = '#37444d';
const DEFAULT_ICON_COLOR = '#ffffff';
// Colours are written into SVG markup: accept hex values and plain colour
// names only, everything else falls back to the default.
function normalizeColor(value, fallback) {
    if (!value) {
        return fallback;
    }
    if (/^#?([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)) {
        return value.startsWith('#') ? value : `#${value}`;
    }
    if (/^[a-zA-Z]{1,32}$/.test(value)) {
        return value;
    }
    return fallback;
}
/**
 * Route-handler helper that renders an SVG icon component to a PNG image.
 *
 * Query parameters:
 *  - `size`  – image dimensions in px (default 320, clamped 16–1024)
 *  - `bg`    – background hex colour (default `#37444d`)
 *  - `color` – icon hex colour (default `#ffffff`)
 *
 * @param id       Icon key used to look up the component in `iconMap`.
 * @param req      Incoming request (used to read query parameters).
 * @param sharp    The `sharp` module (passed as peer dependency).
 * @param iconMap  Map of icon keys → React SVG components.
 * @param fallback Optional fallback component when `id` is not found.
 */
export default function responseIcon(id, req, sharp, iconMap, fallback) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        const { searchParams } = new URL(req.url);
        const requested_size = parseInt((_a = searchParams.get('size')) !== null && _a !== void 0 ? _a : '', 10);
        const size = Math.min(Math.max(Number.isFinite(requested_size) ? requested_size : DEFAULT_SIZE, 16), 1024);
        const bg = normalizeColor(searchParams.get('bg'), DEFAULT_BG);
        const color = normalizeColor(searchParams.get('color'), DEFAULT_ICON_COLOR);
        // own keys only, so `constructor` and friends never resolve to a component
        const Icon = (_b = (Object.prototype.hasOwnProperty.call(iconMap, id)
            ? iconMap[id]
            : undefined)) !== null && _b !== void 0 ? _b : fallback;
        if (!Icon) {
            return new Response(null, { status: 404 });
        }
        const { renderToStaticMarkup } = yield import('react-dom/server');
        const iconMarkup = renderToStaticMarkup(Icon({ fill: color, stroke: color, style: { color } }));
        const coloredMarkup = iconMarkup.replace(/currentColor/g, color);
        const viewBoxMatch = coloredMarkup.match(/viewBox="([^"]*)"/);
        const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 50 50';
        const innerContent = coloredMarkup
            .replace(/<svg[^>]*>/, '')
            .replace(/<\/svg>$/, '');
        const padding = size * 0.1;
        const iconSize = size - padding * 2;
        const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${bg}"/>
  <svg x="${padding}" y="${padding}" width="${iconSize}" height="${iconSize}" viewBox="${viewBox}" fill="${color}" stroke="${color}">
    ${innerContent}
  </svg>
</svg>`;
        const png = yield sharp(Buffer.from(fullSvg))
            .resize(size, size)
            .png()
            .toBuffer();
        return new Response(new Uint8Array(png), {
            status: 200,
            headers: {
                'Content-Type': 'image/png',
                'Cache-Control': 'public, max-age=31536000, immutable',
            },
        });
    });
}

import { getCachePath } from '../utils/filesystem'
import fs from 'fs'
import path from 'path'
import type Sharp from 'sharp'

// upper limit of cached sizes per image, further sizes are rendered but not stored
const max_derivatives = 64

async function canStoreDerivative(cache_dir: string, base: string) {
  try {
    const entries = await fs.promises.readdir(cache_dir)
    return (
      entries.filter(entry => entry.startsWith(`${base}_`)).length <
      max_derivatives
    )
  } catch {
    return false
  }
}

export default async function getProcessedImageData(
  site_id: string = 'default',
  sharp: typeof Sharp | null,
  file_name: string,
  width: number,
  height: number | null = null,
  quality: number = 80,
): Promise<Buffer | false> {
  if (typeof window !== 'undefined') {
    throw new Error('processImageData cannot be run in the browser')
  }

  if (!file_name || (Array.isArray(file_name) && file_name.length === 0)) {
    return false
  }

  const src_path = getCachePath(site_id, 'images', path.basename(file_name))
  const cache_dir = getCachePath(site_id, 'images', 'processed')
  const base = path.basename(src_path, path.extname(src_path))
  const deriv_name = `${base}_${width}x${height ?? 'auto'}_q${quality}.jpg`
  const cache_path = path.join(cache_dir, deriv_name)

  try {
    await fs.promises.mkdir(cache_dir, { recursive: true })

    try {
      const cached_file = await fs.promises.readFile(cache_path)
      return cached_file
    } catch {
      // no cached file, continue
    }

    const buffer = await fs.promises.readFile(src_path)

    if (!sharp) {
      return buffer
    }

    const data = await sharp(buffer)
      .resize(width, height)
      .jpeg({ quality })
      .toBuffer()

    if (await canStoreDerivative(cache_dir, base)) {
      fs.writeFile(cache_path, new Uint8Array(data), () => void 0)
    }

    return data
  } catch {
    return false
  }
}

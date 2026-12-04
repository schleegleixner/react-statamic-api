import fs from 'fs'
import { getCachePath, isInsideCache, isSafeSegment } from '../utils/filesystem'

const not_found = (file_name: string) =>
  new Response(`Die Datei ${file_name} ist nicht verfügbar.`, { status: 404 })

export default async function responseDownload(
  file_name: string,
): Promise<Response> {
  // the name comes from the URL: a plain file name, nothing that leaves the folder
  if (!isSafeSegment(file_name)) {
    return not_found(String(file_name))
  }

  const file_path = getCachePath(false, 'source', file_name)

  if (!isInsideCache(file_path, 'default', 'source')) {
    return not_found(file_name)
  }

  try {
    const stats = await fs.promises.stat(file_path)
    if (!stats.isFile()) {
      return not_found(file_name)
    }
  } catch {
    return not_found(file_name)
  }

  const file_buffer = await fs.promises.readFile(file_path)
  const response = new Response(new Uint8Array(file_buffer))

  response.headers.set('Content-Type', 'application/octet-stream')
  response.headers.set(
    'Content-Disposition',
    // ASCII fallback plus RFC 5987 form, header values must not carry quotes or non-latin characters
    `attachment; filename="${file_name.replace(/[^\x20-\x7E]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file_name)}`,
  )

  return response
}

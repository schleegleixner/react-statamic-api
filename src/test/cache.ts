import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, vi } from 'vitest'

export interface TemporaryCache {
  // project root the library resolves `cache/` against
  root: () => string
  // absolute path below the cache folder
  path: (...parts: string[]) => string
  // write a file below the cache folder, objects are stored as JSON
  write: (relative_path: string, content: unknown) => string
}

// Points process.cwd() at a fresh temporary folder for every test, so the
// cache helpers read and write there instead of the repository.
export function useTemporaryCache(): TemporaryCache {
  let root = ''

  beforeEach(() => {
    root = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'statamic-api-test-')),
    )
    fs.mkdirSync(path.join(root, 'cache'))
    vi.spyOn(process, 'cwd').mockReturnValue(root)
    // the library logs every file it writes
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  const cachePath = (...parts: string[]) => path.join(root, 'cache', ...parts)

  return {
    root: () => root,
    path: cachePath,
    write: (relative_path, content) => {
      const file_path = cachePath(relative_path)
      fs.mkdirSync(path.dirname(file_path), { recursive: true })
      fs.writeFileSync(
        file_path,
        typeof content === 'string' ? content : JSON.stringify(content),
      )
      return file_path
    },
  }
}

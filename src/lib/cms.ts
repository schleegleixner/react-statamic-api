import {
  readApiCacheFile,
  writeApiCache,
  writeBuffer,
  writeContentCache,
} from '../lib/cache'
import { fetchFile, fetchJSON, getCMSEndpoint } from '../utils/api'
import path from 'path'
import {
  moveTemporaryFolder,
  getCachePath,
  getCachedFilePath,
  removePath,
} from '../utils/filesystem'
import { getTimeline } from '../utils/sources'
import {
  FlushChanges,
  FlushRelease,
  RebuildResult,
  ResultType,
  StepResultType,
} from '../types/cms'
import { PageMappingType } from '../types/pages'
import pLimit from 'p-limit'
import { getFileContent } from '../response/responseContent'
import {
  fileNameFromPath,
  needsTransfer,
  prepareTemporaryFolder,
  pruneOrphans,
  readSourceData,
  sourceDataPath,
  writeRelease,
} from './incremental'
import { checkCmsApi } from './contract'
import { withLock } from './lock'

function buildFullUrl(
  url: string | undefined | null,
  site_id: string = 'default',
): string | null {
  if (!url) {
    return null
  }
  if (url.startsWith('http')) {
    return url
  }
  return `/${site_id !== 'default' ? site_id : ''}/${url}`.replace(/\/+/g, '/')
}

export async function fetchFromStatamic(
  sites: string[],
  release: FlushRelease = {},
): Promise<ResultType> {
  const results: StepResultType[] = []
  const endpoint = getCMSEndpoint()

  // an incompatible CMS must not replace a working cache
  const incompatible = await checkCmsApi()

  if (incompatible) {
    // eslint-disable-next-line no-console
    console.error(`❌ ${incompatible}`)
    return {
      message: incompatible,
      error: incompatible,
      endpoint,
      results: [{ name: 'step::contract', success: false, error: incompatible }],
      success: false,
    }
  }

  const rebuild_results = await rebuildCache(sites, release)
  const rebuild_success = rebuild_results.every(
    result => result.success === true,
  )

  results.push({
    name: 'step::rebuild',
    success: rebuild_success,
    payload: rebuild_results,
  })

  const overall_success = results.every(step => step.success)
  const message = overall_success
    ? `Success! Cache has been flushed and rebuilt.`
    : `Some steps failed. Check the results for more information.`

  return { message, endpoint, results, success: overall_success }
}

async function fetchFromRemote(
  temporary_folder: string,
  site_id: string = 'default',
  content_type: string = 'content',
  collection_id?: string,
  id?: string | number,
  options?: { silentNotFound?: boolean },
): Promise<unknown | null> {
  const base_url = getCMSEndpoint()
  const parts = [content_type, collection_id, id].filter(Boolean)
  const endpoint = `${base_url}${parts.join('/')}?site_id=${site_id}`

  const payload = await fetchJSON(endpoint, {
    silentNotFound: options?.silentNotFound,
  })
  if (!payload) {
    return null
  }

  await writeContentCache(
    temporary_folder,
    content_type,
    collection_id ?? undefined,
    id ?? undefined,
    payload,
  )

  return payload
}

// Fetch the list of available global handles from the /globals API endpoint.
// Used as a fallback when SET_GLOBAL is not configured via env.
async function fetchGlobalHandles(
  site_id: string = 'default',
): Promise<string[]> {
  const base_url = getCMSEndpoint()
  const endpoint = `${base_url}globals?site_id=${site_id}`

  const payload = (await fetchJSON(endpoint, { silentNotFound: true })) as
    { handle: string }[] | null

  if (!Array.isArray(payload)) {
    return []
  }

  return payload
    .map(entry => entry?.handle)
    .filter((handle): handle is string => typeof handle === 'string')
}

async function fetchContent(
  temporary_folder: string,
  site_id: string = 'default',
  collection_id: string,
  id?: string | number,
): Promise<any> {
  const singular_id = collection_id.endsWith('s')
    ? collection_id.slice(0, -1)
    : collection_id

  return await fetchFromRemote(
    temporary_folder,
    site_id,
    'content',
    singular_id,
    id,
  )
}

async function createPopulatedCollection(
  temporary_folder: string,
  collection_id: string,
  site_id: string = 'default',
): Promise<any> {
  const json_data = getFileContent(
    temporary_folder,
    'collection',
    collection_id,
    false,
  )
  const collection = json_data?.payload
  // const collection = await getCollection(collection_id, temporary_folder)

  if (!collection) {
    // eslint-disable-next-line no-console
    console.warn(
      `⚠️ Collection not found: ${collection_id} (${temporary_folder})`,
      collection,
    )
    return null
  }

  // Statamic only returns the slug-based `url` for each entry; the parent
  // hierarchy is not pre-resolved. Walk the parent chain ourselves to build
  // the full nested path before populating entries.
  const resolved_path_by_id = new Map<string, string>()
  if (collection_id === 'pages' && Array.isArray(collection)) {
    const pages_by_id = new Map<string, any>(
      collection.map((p: any) => [p.id, p]),
    )

    const resolvePath = (entry: any, visited: Set<string>): string => {
      if (!entry?.url) {
        return ''
      }
      if (visited.has(entry.id)) {
        return entry.url
      }
      visited.add(entry.id)

      const segment = entry.url.replace(/^\/+|\/+$/g, '')
      const parent_entry = entry.parent?.id
        ? pages_by_id.get(entry.parent.id)
        : null

      if (!parent_entry) {
        return segment ? `/${segment}` : '/'
      }

      const parent_path =
        resolved_path_by_id.get(parent_entry.id) ??
        resolvePath(parent_entry, visited)

      if (!segment) {
        return parent_path
      }
      return parent_path === '/' ? `/${segment}` : `${parent_path}/${segment}`
    }

    for (const entry of collection) {
      if (entry?.id) {
        resolved_path_by_id.set(entry.id, resolvePath(entry, new Set()))
      }
    }
  }

  await Promise.all(
    collection.map(async (entry: any) => {
      // url rewrites (add site_id in front)
      if (entry.url) {
        entry.site_id = site_id
        const resolved_url = resolved_path_by_id.get(entry.id) ?? entry.url
        entry.full_url = buildFullUrl(resolved_url, site_id)

        if (entry.parent) {
          const parent_resolved =
            resolved_path_by_id.get(entry.parent.id) ?? entry.parent.url
          entry.parent.full_url = buildFullUrl(parent_resolved, site_id)
        }
      }

      // tiles
      if (entry.tile_id) {
        entry.content = await getFileContent(
          temporary_folder,
          'content',
          'tile',
          entry.tile_id,
        )?.payload
      }

      // pages
      if (collection_id === 'pages') {
        entry.content = await getFileContent(
          temporary_folder,
          'content',
          'page',
          entry.slug,
        )?.payload
      }

      // sources: the rows come from the CMS as they are
      if (collection_id === 'sources' && entry.file_name) {
        const content =
          readSourceData(temporary_folder, entry.file_name)?.rows ?? []
        const timeline = getTimeline(content)
        entry.content = content
        entry.timeline = timeline
        entry.entry_count = timeline.length ?? 0
      }
    }),
  )

  await writeContentCache(
    temporary_folder,
    'collection',
    `${collection_id}.populated`,
    false,
    collection,
  )

  return collection
}

type NavItemRaw = {
  id?: string
  entry?: string
  slug?: string
  title?: string
  aria_label?: string
  target?: string
  url?: string
  children?: NavItemRaw[]
  items?: NavItemRaw[]
}

type NavItemPopulated = {
  id: string | null
  slug: string | null
  title: string | null
  aria_label: string | null
  target: string
  full_url: string | null
  children: NavItemPopulated[]
}

async function createPopulatedNavigation(
  temporary_folder: string,
  handle: string,
  site_id: string = 'default',
): Promise<{
  handle: string
  title: string | null
  items: NavItemPopulated[]
} | null> {
  const json_data = getFileContent(
    temporary_folder,
    'navigation',
    handle,
    false,
  )
  const navigation = json_data?.payload

  if (!navigation) {
    // eslint-disable-next-line no-console
    console.warn(`⚠️ Navigation not found: ${handle} (${temporary_folder})`)
    return null
  }

  const pages_data = getFileContent(
    temporary_folder,
    'collection',
    'pages.populated',
    false,
  )
  const pages: PageMappingType[] = pages_data?.payload ?? []
  const pages_by_id = new Map(pages.map(p => [p.id, p]))
  const pages_by_slug = new Map(pages.map(p => [p.slug, p]))

  // `entry` is a page id, `slug` falls back when no entry is linked
  const mapItem = (item: NavItemRaw): NavItemPopulated => {
    const page = item.entry
      ? (pages_by_id.get(item.entry) ?? pages_by_slug.get(item.entry))
      : item.slug
        ? pages_by_slug.get(item.slug)
        : undefined
    const child_items = item.children ?? item.items ?? []
    const is_external = item.url?.startsWith('http') ?? false

    return {
      id: page?.id ?? item.id ?? null,
      slug: page?.slug ?? item.slug ?? null,
      title: item.title ?? page?.title ?? null,
      aria_label: item.aria_label ?? item.title ?? page?.title ?? null,
      target: item.target ?? (is_external ? '_blank' : '_self'),
      full_url: page?.full_url ?? buildFullUrl(item.url, site_id),
      children: Array.isArray(child_items) ? child_items.map(mapItem) : [],
    }
  }

  const populated = {
    handle: navigation.handle ?? handle,
    title: navigation.title ?? null,
    items: Array.isArray(navigation.items) ? navigation.items.map(mapItem) : [],
  }

  await writeContentCache(
    temporary_folder,
    'navigation',
    `${handle}.populated`,
    false,
    populated,
  )

  return populated
}

export async function getAPI(
  api: string,
  use_cache: boolean = true,
  lifetime: number = 6 * 60,
): Promise<any> {
  const file_name = api.replace(/\//g, '_')

  // an entry without a positive lifetime would never expire
  if (!Number.isFinite(lifetime) || lifetime <= 0) {
    lifetime = 6 * 60
  }

  // Read the cache straight from disk (no self-HTTP roundtrip).
  const cached = use_cache ? readApiCacheFile(file_name) : null

  // Fresh cache hit: serve immediately. Bare files (e.g. externally written
  // arrays) carry no expiry and are therefore always treated as fresh.
  if (cached && !cached.expired) {
    return cached.data
  }

  // Cache missing or stale: try to (re)fetch from the CMS.
  const endpoint = `${getCMSEndpoint()}${api}`
  const payload = await fetchJSON(endpoint)

  if (payload !== null) {
    // save the data to the cache
    writeApiCache(file_name, payload, lifetime)
    return payload
  }

  // Refetch failed (upstream error / offline / no CMS route for this key).
  // Serve stale cache if we have any — outdated data beats a hard 404.
  if (cached) {
    return cached.data
  }

  return null
}

async function downloadFile(
  temporary_folder: string,
  file_path: string,
  folder: string,
): Promise<boolean> {
  // if endpoint has no http(s):// prefix, prepend the CMS endpoint
  const endpoint = file_path.startsWith('http')
    ? file_path
    : getCMSEndpoint(path.join(folder, file_path))
  const target = getCachePath(
    temporary_folder,
    folder,
    fileNameFromPath(file_path),
  )
  // drop an outdated copy first: a failed download then leaves the file
  // missing, so the next incremental flush retries it
  removePath(target)
  const content = await fetchFile(endpoint)

  if (!content) {
    return false
  }

  return writeBuffer(target, content)
}

// Store the rows the CMS built from a source file, together with their hash.
async function downloadSourceData(
  temporary_folder: string,
  source: { file_name: string; data_url: string },
): Promise<boolean> {
  const target = sourceDataPath(temporary_folder, source.file_name)
  // see downloadFile: a failed transfer leaves the file missing
  removePath(target)
  const payload = await fetchJSON(source.data_url)

  if (!Array.isArray(payload?.rows)) {
    return false
  }

  return writeBuffer(
    target,
    Buffer.from(JSON.stringify({ hash: payload.hash, rows: payload.rows })),
  )
}

// rebuild the cache for all sites
export async function rebuildCache(
  sites: string[],
  release: FlushRelease = {},
): Promise<RebuildResult[]> {
  // if no sites are defined, use a default site
  if (!sites || sites.length === 0) {
    return []
  }

  // eslint-disable-next-line no-console
  console.log('🔄 Rebuilding cache for sites:', sites)

  const results = await Promise.all(
    sites.map(site =>
      // rebuilds of one site share its temporary folder: run them in turn;
      // a CLI flush parallel to the server is not covered
      withLock(`rebuild:${site}`, async () => {
        const name = 'site::' + site
        // one temporary folder per site, so parallel rebuilds can't mix
        const temporary_folder = `temp-${site}`
        try {
          const mode = prepareTemporaryFolder(temporary_folder, site, release)
          // eslint-disable-next-line no-console
          console.log(
            `ℹ️ Rebuild mode for site ${site}: ${mode} (base: ${release.base ?? '-'}, release: ${release.release ?? '-'})`,
          )
          const fetch_result = await fetchForSite(
            temporary_folder,
            site,
            mode === 'incremental' ? release.changes : undefined,
          )

          // check if any step failed
          if (fetch_result.every(result => result.success === true)) {
            writeRelease(temporary_folder, release.release)

            if (!(await moveTemporaryFolder(temporary_folder, site))) {
              return { name, success: false, mode, result: fetch_result }
            }

            return {
              name,
              success: true,
              mode,
              release: release.release ?? null,
              result: fetch_result,
            }
          }
          return { name, success: false, mode, result: fetch_result }
        } catch (e) {
          // eslint-disable-next-line no-console
          console.error(`❌ Error fetching site: ${site}`, e)
          return { name, success: false, result: e }
        }
      }),
    ),
  )

  return results
}

// fetch all data for a specific site. With `changes` the temporary folder
// already holds a copy of the current cache: lists, pages, taxonomies,
// globals and navigation are refetched anyway, tiles and files only when
// changed or missing, and items that vanished from the lists are removed.
async function fetchForSite(
  temporary_folder: string,
  site_id: string,
  changes?: FlushChanges,
) {
  const collections = process.env.SET_COLLECTIONS
    ? process.env.SET_COLLECTIONS.split(',')
    : ['pages', 'sources', 'images', 'tiles']
  const taxonomies = process.env.SET_TAXONOMIES
    ? process.env.SET_TAXONOMIES.split(',')
    : ['icons', 'action_fields', 'sdg_targets']
  // Globals can be set via env (SET_GLOBAL). When the env is missing, fall
  // back to the /globals API endpoint, which returns the available handles.
  const global = process.env.SET_GLOBAL
    ? process.env.SET_GLOBAL.split(',')
    : await fetchGlobalHandles(site_id)
  const data: any = {}
  const results: RebuildResult[] = []

  const limit = pLimit(10) // limit concurrent requests

  const collection_results = await Promise.all(
    collections.map(c =>
      fetchFromRemote(temporary_folder, site_id, 'collection', c),
    ),
  )
  collections.forEach((c, i) => {
    data[c] = collection_results[i]
    // a stale list copied from the cache must not pass as fresh
    if (changes) {
      results.push({ name: 'collection::' + c, success: !!data[c] })
    }
  })

  if (changes) {
    pruneOrphans(temporary_folder, data)
  }

  const tasks_content: Promise<any>[] = []
  const tasks_files: Promise<any>[] = []
  let navigation_handles: string[] = []

  ;(data.tiles ?? [])
    .filter((tile: { tile_id: string }) =>
      needsTransfer(
        changes,
        'tiles',
        tile.tile_id,
        getCachedFilePath(temporary_folder, 'content', 'tile', tile.tile_id),
      ),
    )
    .forEach((tile: { tile_id: string }) =>
      tasks_content.push(
        limit(() =>
          fetchContent(temporary_folder, site_id, 'tile', tile.tile_id).then(
            r => results.push({ name: 'tile::' + tile.tile_id, success: !!r }),
          ),
        ),
      ),
    )
  ;(data.pages ?? []).forEach((page: { slug: string }) =>
    tasks_content.push(
      limit(() =>
        fetchContent(temporary_folder, site_id, 'page', page.slug).then(r =>
          results.push({ name: 'page::' + page.slug, success: !!r }),
        ),
      ),
    ),
  )

  taxonomies.forEach(t =>
    tasks_content.push(
      limit(() =>
        fetchFromRemote(temporary_folder, site_id, 'taxonomy', t).then(r =>
          results.push({ name: 'taxonomy::' + t, success: !!r }),
        ),
      ),
    ),
  )

  global.forEach(g =>
    tasks_content.push(
      limit(() =>
        fetchFromRemote(temporary_folder, site_id, 'global', g).then(r =>
          results.push({ name: 'global::' + g, success: !!r }),
        ),
      ),
    ),
  )

  tasks_content.push(
    limit(async () => {
      const list_payload = (await fetchFromRemote(
        temporary_folder,
        site_id,
        'navigation',
        undefined,
        undefined,
        { silentNotFound: true },
      )) as { handle: string }[] | null
      // navigation list is optional (silentNotFound); a missing list must not
      // fail the rebuild and block moveTemporaryFolder from running
      results.push({ name: 'navigation::list', success: true })
      navigation_handles = (list_payload ?? []).map(({ handle }) => handle)
      await Promise.all(
        navigation_handles.map(handle =>
          limit(() =>
            fetchFromRemote(
              temporary_folder,
              site_id,
              'navigation',
              handle,
              undefined,
              { silentNotFound: true },
            ).then(r =>
              results.push({ name: 'navigation::' + handle, success: !!r }),
            ),
          ),
        ),
      )
    }),
  )

  // source files are only cached where a tile offers them as download
  const files: {
    list: string
    folder: string
    key: keyof FlushChanges
    wanted?: (file: any) => boolean
  }[] = [
    { list: 'images', folder: 'images', key: 'images' },
    {
      list: 'sources',
      folder: 'source',
      key: 'sources',
      wanted: source => source.downloadable === true,
    },
  ]

  // rows of every source; refetched when the CMS reports another state
  ;(data.sources ?? [])
    .filter(
      (source: { file_name: string; data_hash?: string }) =>
        !changes ||
        changes.sources.includes(source.file_name) ||
        (readSourceData(temporary_folder, source.file_name)?.hash ?? null) !==
          (source.data_hash ?? null),
    )
    .forEach((source: { file_name: string; data_url: string }) =>
      tasks_files.push(
        limit(() =>
          downloadSourceData(temporary_folder, source).then(r =>
            results.push({
              name: `source_data::${source.file_name}`,
              success: r === true,
            }),
          ),
        ),
      ),
    )

  files.forEach(({ list, folder, key, wanted }) =>
    (data[list] ?? [])
      .filter((file: any) => !wanted || wanted(file))
      .filter((file: { url: string; file_name: string }) =>
        needsTransfer(
          changes,
          key,
          file.file_name,
          getCachePath(temporary_folder, folder, fileNameFromPath(file.url)),
        ),
      )
      .forEach((file: { url: string; file_name: string }) =>
        tasks_files.push(
          limit(() =>
            downloadFile(temporary_folder, file.url, folder).then(r =>
              results.push({
                name: `${key.slice(0, -1)}::${file.file_name}`,
                success: r === true,
              }),
            ),
          ),
        ),
      ),
  )

  // eslint-disable-next-line no-console
  console.log(
    `ℹ️ Fetching content for site: ${site_id}, tasks: ${tasks_content.length}`,
  )
  await Promise.all(tasks_content)

  // eslint-disable-next-line no-console
  console.log(
    `ℹ️ Fetching files for site: ${site_id}, tasks: ${tasks_files.length}`,
  )
  await Promise.all(tasks_files)

  // eslint-disable-next-line no-console
  console.log(`ℹ️ Fetched ${results.length} items for site: ${site_id}`)

  for (const c of collections) {
    // eslint-disable-next-line no-console
    console.log(`ℹ️ Creating populated collection: ${c} (${site_id})`)
    const result = await createPopulatedCollection(temporary_folder, c, site_id)
    results.push({
      name: 'populated_collection::' + c,
      success: result !== null,
    })
  }

  // eslint-disable-next-line no-console
  console.log(
    `ℹ️ Creating populated navigation: ${navigation_handles.length} (${site_id})`,
  )

  for (const handle of navigation_handles) {
    // eslint-disable-next-line no-console
    console.log(`ℹ️ Creating populated navigation: ${handle} (${site_id})`)
    const result = await createPopulatedNavigation(
      temporary_folder,
      handle,
      site_id,
    )
    results.push({
      name: 'populated_navigation::' + handle,
      success: result !== null,
    })
  }

  return results
}

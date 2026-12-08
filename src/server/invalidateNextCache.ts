export const cache_tags = ['cached_data', 'cached_files']

// Drop everything Next has cached from the file cache. Loaded on demand:
// `next/cache` only exists inside a running Next server, the CLI has none.
export default async function invalidateNextCache(): Promise<boolean> {
  try {
    const { revalidatePath, revalidateTag } = await import('next/cache')

    cache_tags.forEach(tag => revalidateTag(tag, { expire: 0 }))
    revalidatePath('/', 'layout')

    return true
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('🚫 Could not invalidate the Next.js cache:', error)
    return false
  }
}

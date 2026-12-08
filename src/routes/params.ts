// Second argument Next passes to a route handler of a dynamic segment.
export type RouteContext = {
  params: Promise<Record<string, string | string[] | undefined>>
}

// Value of the route's dynamic segment, whatever the folder is called
// (`[id]`, `[name]`, ...). Catch-all segments yield their first part.
export async function getRouteParam(context: RouteContext): Promise<string> {
  const [value] = Object.values(await context.params)

  return (Array.isArray(value) ? value[0] : value) ?? ''
}

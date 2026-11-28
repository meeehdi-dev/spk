// Internal only (ops audit via docker exec): proxied or non-local requests get a 404.
export default defineEventHandler(event => {
  const host = getRequestHeader(event, 'host') ?? ''
  if (getRequestHeader(event, 'x-forwarded-for') || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    throw createError({ statusCode: 404 })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  try {
    useDb().$client.prepare('select 1').get()
    return { status: 'ok' }
  } catch {
    setResponseStatus(event, 503)
    return { status: 'error' }
  }
})

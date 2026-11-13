export default {
  async fetch(request, env) {
    if (!env.BACKEND_API_ORIGIN) {
      return Response.json({ error: 'API gateway is not configured.' }, { status: 503 })
    }

    const incomingUrl = new URL(request.url)
    const backendUrl = new URL(env.BACKEND_API_ORIGIN)
    backendUrl.pathname = `${backendUrl.pathname.replace(/\/$/, '')}${incomingUrl.pathname}`
    backendUrl.search = incomingUrl.search

    // Forward the original Authorization header so the API can validate the
    // Auth0 access token with its existing JWT middleware.
    return fetch(new Request(backendUrl, request))
  }
}

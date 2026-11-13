export default {
  async fetch(request, env) {
    const allowedOrigins = (env.FRONTEND_ORIGINS || 'https://triageflow.site,https://www.triageflow.site')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
    const requestOrigin = request.headers.get('Origin')
    const allowedOrigin = allowedOrigins.includes(requestOrigin) ? requestOrigin : null

    const corsHeaders = new Headers()
    corsHeaders.set('Vary', 'Origin')
    if (allowedOrigin) {
      corsHeaders.set('Access-Control-Allow-Origin', allowedOrigin)
    }

    if (request.method === 'OPTIONS') {
      if (!allowedOrigin) {
        return new Response(null, { status: 403, headers: corsHeaders })
      }

      corsHeaders.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
      corsHeaders.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept')
      corsHeaders.set('Access-Control-Max-Age', '86400')
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    if (!env.BACKEND_API_ORIGIN) {
      return Response.json({ error: 'API gateway is not configured.' }, { status: 503, headers: corsHeaders })
    }

    const incomingUrl = new URL(request.url)
    const backendUrl = new URL(env.BACKEND_API_ORIGIN)
    backendUrl.pathname = `${backendUrl.pathname.replace(/\/$/, '')}${incomingUrl.pathname}`
    backendUrl.search = incomingUrl.search

    // Forward the original Authorization header so the API can validate the
    // Auth0 access token with its existing JWT middleware.
    const backendResponse = await fetch(new Request(backendUrl, request))
    const responseHeaders = new Headers(backendResponse.headers)
    corsHeaders.forEach((value, key) => responseHeaders.set(key, value))

    return new Response(backendResponse.body, {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      headers: responseHeaders
    })
  }
}

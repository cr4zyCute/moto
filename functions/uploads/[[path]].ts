interface Env {
  BACKEND_API_URL?: string;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: Env;
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  // Serve static bundled uploads from Cloudflare Edge first.
  // Note: Cloudflare Pages SPA fallback returns 200 OK with text/html (index.html)
  // for missing files, so only trust the static response when it is NOT HTML.
  const staticResponse = await env.ASSETS.fetch(request);
  const staticContentType = (staticResponse.headers.get('content-type') || '').toLowerCase();
  const isSpaHtmlFallback = staticContentType.startsWith('text/html');
  if (staticResponse.status === 304 || (staticResponse.ok && !isSpaHtmlFallback)) {
    return staticResponse;
  }

  // Fallback to backend server for newly uploaded images
  const rawBackend = String(env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');
  if (!rawBackend) {
    return new Response('Not Found', { status: 404 });
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = `${rawBackend}${incomingUrl.pathname}${incomingUrl.search}`;

  try {
    const upstream = await fetch(targetUrl, { method });
    if (!upstream.ok) {
      return new Response('Not Found', { status: upstream.status === 404 ? 404 : upstream.status });
    }
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.delete('content-encoding');
    responseHeaders.delete('transfer-encoding');
    return new Response(method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return new Response('Image upstream unavailable', { status: 502 });
  }
}

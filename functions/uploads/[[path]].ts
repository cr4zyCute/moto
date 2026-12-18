interface Env {
  BACKEND_API_URL?: string;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: Env;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const { request, env } = context;

  // Serve static bundled uploads from Cloudflare Edge first
  const staticResponse = await env.ASSETS.fetch(request);
  if (staticResponse.status !== 404) {
    return staticResponse;
  }

  // Fallback to backend server for newly uploaded images
  const rawBackend = String(env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');
  if (!rawBackend) {
    return staticResponse;
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = `${rawBackend}${incomingUrl.pathname}${incomingUrl.search}`;

  try {
    const upstream = await fetch(targetUrl, { method: 'GET' });
    if (!upstream.ok) return staticResponse;
    return new Response(upstream.body, {
      status: upstream.status,
      headers: upstream.headers,
    });
  } catch {
    return staticResponse;
  }
}

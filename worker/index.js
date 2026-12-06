// Traino Cloud Worker
// Preparación para integrar frontend y API bajo el mismo origen.
// Este archivo todavía no está conectado a Wrangler.

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (
      request.method === 'GET' &&
      url.pathname === '/api/health'
    ) {
      return Response.json({
        ok: true,
        service: 'traino',
        status: 'ready'
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return Response.json(
      {
        ok: false,
        error: 'Not found'
      },
      { status: 404 }
    );
  }
};

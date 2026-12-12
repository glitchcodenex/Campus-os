interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> }
}

/**
 * CAMPUS//OS is a local-first SPA. The worker only serves the built assets;
 * it stores nothing and needs no API keys.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return env.ASSETS.fetch(request)
  },
}

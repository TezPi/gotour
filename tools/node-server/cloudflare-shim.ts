/**
 * Minimal DurableObject base class so GameRoom and Matchmaker run natively
 * on Node.js without the Cloudflare Workers runtime.
 */
export class DurableObject<E = unknown> {
  protected ctx: unknown;
  protected env: E;

  constructor(ctx: unknown, env: E) {
    this.ctx = ctx;
    this.env = env;
  }
}

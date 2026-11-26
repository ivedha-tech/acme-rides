import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { badRequest, HttpError } from './domain/errors';
import type { RideService } from './domain/rideService';
import { parseAcceptRequest, parseRideRequest } from './domain/validation';

export interface AppOptions {
  /** Origin allowed by CORS; undefined means no CORS headers are sent. */
  corsAllowedOrigin?: string;
  /** Receives one structured record per request; omit to stay silent. */
  log?: (record: Record<string, unknown>) => void;
}

interface Reply {
  status: number;
  body: unknown;
}

interface Context {
  params: string[];
  query: URLSearchParams;
  readBody: () => Promise<unknown>;
}

interface Route {
  method: string;
  pattern: RegExp;
  handler: (ctx: Context) => Reply | Promise<Reply>;
}

const MAX_BODY_BYTES = 64 * 1024;

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    size += buf.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large');
    chunks.push(buf);
  }
  if (size === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw badRequest('Request body is not valid JSON');
  }
}

function buildRoutes(service: RideService): Route[] {
  const ok = (body: unknown): Reply => ({ status: 200, body });
  return [
    {
      method: 'GET',
      pattern: /^\/healthz$/,
      handler: () => ok({ status: 'ok', service: 'backend' }),
    },
    { method: 'GET', pattern: /^\/places$/, handler: () => ok(service.places()) },
    { method: 'GET', pattern: /^\/drivers$/, handler: () => ok(service.listDrivers()) },
    {
      method: 'POST',
      pattern: /^\/rides\/estimate$/,
      handler: async (ctx) => ok(service.estimate(parseRideRequest(await ctx.readBody()))),
    },
    {
      method: 'POST',
      pattern: /^\/rides$/,
      handler: async (ctx) => ({
        status: 201,
        body: service.request(parseRideRequest(await ctx.readBody())),
      }),
    },
    {
      method: 'GET',
      pattern: /^\/rides$/,
      handler: (ctx) => ok(service.list(ctx.query.get('status') ?? undefined)),
    },
    { method: 'GET', pattern: /^\/rides\/([^/]+)$/, handler: (ctx) => ok(service.get(ctx.params[0])) },
    {
      method: 'POST',
      pattern: /^\/rides\/([^/]+)\/cancel$/,
      handler: (ctx) => ok(service.cancel(ctx.params[0])),
    },
    {
      method: 'POST',
      pattern: /^\/rides\/([^/]+)\/accept$/,
      handler: async (ctx) => {
        const { driverId } = parseAcceptRequest(await ctx.readBody());
        return ok(service.accept(ctx.params[0], driverId));
      },
    },
  ];
}

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  res.end(payload);
}

function decodeParams(match: RegExpExecArray): string[] {
  try {
    return match.slice(1).map(decodeURIComponent);
  } catch {
    throw badRequest('Malformed URL');
  }
}

/** Builds the HTTP server (not yet listening) for the rides API. */
export function createApp(service: RideService, options: AppOptions = {}): Server {
  const routes = buildRoutes(service);

  const corsHeaders = (): Record<string, string> =>
    options.corsAllowedOrigin
      ? {
          'access-control-allow-origin': options.corsAllowedOrigin,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          vary: 'Origin',
        }
      : {};

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const started = Date.now();
    const method = req.method ?? 'GET';
    let status = 500;
    let path = '/';
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      path = url.pathname;

      if (method === 'OPTIONS' && options.corsAllowedOrigin) {
        status = 204;
        res.writeHead(204, { ...corsHeaders(), 'content-length': '0' });
        res.end();
        return;
      }

      const matching = routes
        .map((route) => ({ route, match: route.pattern.exec(path) }))
        .filter((m): m is { route: Route; match: RegExpExecArray } => m.match !== null);

      const hit = matching.find((m) => m.route.method === method);
      if (!hit) {
        if (matching.length > 0) {
          const allow = [...new Set(matching.map((m) => m.route.method))].join(', ');
          status = 405;
          send(res, 405, { message: 'Method not allowed' }, { allow, ...corsHeaders() });
        } else {
          status = 404;
          send(res, 404, { message: 'Not found' }, corsHeaders());
        }
        return;
      }

      const reply = await hit.route.handler({
        params: decodeParams(hit.match),
        query: url.searchParams,
        readBody: () => readJsonBody(req),
      });
      status = reply.status;
      send(res, reply.status, reply.body, corsHeaders());
    } catch (err) {
      if (err instanceof HttpError) {
        status = err.status;
        send(res, err.status, { message: err.message }, {
          ...corsHeaders(),
          ...(err.status === 413 ? { connection: 'close' } : {}),
        });
      } else {
        status = 500;
        options.log?.({ level: 'error', msg: 'unhandled error', error: String(err) });
        send(res, 500, { message: 'Internal server error' }, corsHeaders());
      }
    } finally {
      options.log?.({ level: 'info', msg: 'request', method, path, status, ms: Date.now() - started });
    }
  }

  return createServer((req, res) => {
    void handle(req, res);
  });
}

import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { LarperApi } from "./mocks/larper-api";
import { corsHeaders, preflightHeaders } from "./mocks/cors";

/**
 * Larper's API mock on a real port, for tests of what the browser itself decides. With
 * Playwright's interception (`route`) on, Playwright answers every preflight and approves any
 * method; here the browser asks this server, with the API's real CORS settings, and doesn't send
 * what they don't allow.
 */
export async function apiServer() {
  const server = {
    port: 0,
    api: undefined as LarperApi | undefined,
    token: undefined as string | undefined,
    /** Every request that arrived, preflights included, e.g. "OPTIONS /me". */
    received: [] as string[],
    close: () => {},
  };

  const http = createServer(async (req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    server.received.push(`${req.method} ${path}`);
    const { origin, authorization } = req.headers;
    if (req.method === "OPTIONS") {
      res.writeHead(204, preflightHeaders(origin)).end();
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    const { status, json } = server.api!.respond(
      req.method!, path, body ? JSON.parse(body) : null, authorization, server.token,
    );
    res.writeHead(status, { ...corsHeaders(origin), "Content-Type": "application/json" }).end(JSON.stringify(json));
  });

  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  server.port = (http.address() as AddressInfo).port;
  server.close = () => {
    http.closeAllConnections();
    http.close();
  };
  return server;
}

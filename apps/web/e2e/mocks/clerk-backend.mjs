// Stands in for Clerk's backend API: the public key the app's server checks session tokens
// against, and an endpoint that signs one for the tests. The key pair is made at start-up and
// never leaves this process, so there is no key in the repo and no way to use it elsewhere.
import { createSign, generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.CLERK_BACKEND_PORT ?? 3102); // CLERK_BACKEND_ORIGIN in origins.ts
const KID = "ins_e2e";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwks = { keys: [{ ...publicKey.export({ format: "jwk" }), kid: KID, alg: "RS256", use: "sig" }] };

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
function sessionToken(origin) {
  const iat = Math.floor(Date.now() / 1000) - 10;
  const claims = {
    azp: origin, iss: "https://clerk.e2e.invalid", sub: "user_e2e", sid: "sess_e2e", sts: "active", v: 2,
    iat, nbf: iat, exp: iat + 3600,
  };
  const body = `${encode({ alg: "RS256", kid: KID, typ: "JWT" })}.${encode(claims)}`;
  return { token: `${body}.${createSign("RSA-SHA256").update(body).sign(privateKey, "base64url")}`, iat };
}

createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const answers = { "/v1/jwks": () => jwks, "/session": () => sessionToken(url.searchParams.get("origin")) };
  const answer = answers[url.pathname];
  res.writeHead(answer ? 200 : 404, { "Content-Type": "application/json" });
  res.end(JSON.stringify(answer ? answer() : { error: `not mocked: ${url.pathname}` }));
}).listen(PORT, "127.0.0.1");

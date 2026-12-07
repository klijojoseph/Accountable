import { createPrivateKey, generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * The end-to-end tests sign in with a key pair made for them, never with a real password.
 * The backend is started with the public half (ACCOUNTABLE_TEST_PUBLIC_KEY), and the tests sign
 * sessions with the private half. The file is git-ignored, and it is made once and then reused.
 */
export const TEST_KEY_FILE = path.resolve("data", "e2e-auth.json");

interface TestKeyFile {
  privateKeyPem: string;
  publicKeyPem: string;
}

/** The test key pair, made if it does not exist yet. */
export function testKeys(): TestKeyFile {
  if (!existsSync(TEST_KEY_FILE)) {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    mkdirSync(path.dirname(TEST_KEY_FILE), { recursive: true });
    writeFileSync(
      TEST_KEY_FILE,
      JSON.stringify({
        privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
        publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
      }),
    );
  }
  return JSON.parse(readFileSync(TEST_KEY_FILE, "utf8")) as TestKeyFile;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/** A signed-in person's access token, with the claims the backend checks. */
export function testAccessToken(email: string, expiresInSeconds = 3600): string {
  const privateKey: KeyObject = createPrivateKey(testKeys().privateKeyPem);
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      iss: "accountable-test",
      aud: "authenticated",
      exp: now + expiresInSeconds,
      iat: now,
      role: "authenticated",
      email,
    }),
  );
  const signature = base64url(sign("sha256", Buffer.from(`${header}.${payload}`), privateKey));
  return `${header}.${payload}.${signature}`;
}

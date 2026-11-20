import "server-only";

import { createECDH, createPrivateKey, generateKeyPairSync, sign, type JsonWebKey } from "node:crypto";

/**
 * Signing for the True Markets Gateway, with Node's built-in crypto only.
 *
 * Two keys, two jobs (docs: gateway/requests-and-signing):
 * - The organization API key signs "{key_id}.{timestamp}" to mint an organization token.
 * - The signer key signs every payload an order or transfer returns, before execute.
 */

/** The JSON file the True Markets dashboard downloads for an organization API key. */
export interface OrgApiKey {
  key_id: string;
  private_key: JsonWebKey;
}

/** A signer key in the dashboard's format: hex strings. */
export interface SignerKey {
  /** Compressed P-256 public key, 66 hex characters. Registered on each user. */
  signer_public_key: string;
  /** 32-byte P-256 private key, 64 hex characters. Never leaves our server. */
  signer_private_key: string;
}

/** ES256 signature of "{key_id}.{timestamp}", r||s, base64url (docs: authenticate a request). */
export function signApiKeyChallenge(apiKey: OrgApiKey, timestamp: number): string {
  const key = createPrivateKey({ key: apiKey.private_key, format: "jwk" });
  return sign("sha256", Buffer.from(`${apiKey.key_id}.${timestamp}`), {
    key,
    dsaEncoding: "ieee-p1363",
  }).toString("base64url");
}

export interface Stamper {
  publicKey: string;
  /** Signs one payload string exactly as the API returned it. Returns one `signatures[]` entry. */
  stamp(payload: string): string;
}

export function createStamper(signer: SignerKey): Stamper {
  const privateHex = signer.signer_private_key.trim().toLowerCase().padStart(64, "0");
  const d = Buffer.from(privateHex, "hex");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(d);
  const point = ecdh.getPublicKey(); // 0x04 || x || y
  const key = createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      d: d.toString("base64url"),
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    },
  });
  const publicKey = ecdh.getPublicKey("hex", "compressed");
  if (publicKey !== signer.signer_public_key.trim().toLowerCase()) {
    throw new Error("Signer key is inconsistent: its public key does not match its private key.");
  }

  return {
    publicKey,
    stamp(payload: string): string {
      // ECDSA P-256 + SHA-256 over the payload's UTF-8 bytes. Node's default encoding is DER.
      const signature = sign("sha256", Buffer.from(payload, "utf8"), key).toString("hex");
      const envelope = JSON.stringify({
        publicKey,
        signature,
        scheme: "SIGNATURE_SCHEME_TK_API_P256",
      });
      return Buffer.from(envelope).toString("base64url");
    },
  };
}

/** Makes a new P-256 signer key. Whoever holds it controls every wallet registered with it. */
export function generateSignerKey(): SignerKey {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = privateKey.export({ format: "jwk" });
  if (!jwk.d) throw new Error("Key generation returned no private component.");
  const privateHex = Buffer.from(jwk.d, "base64url").toString("hex").padStart(64, "0");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(Buffer.from(privateHex, "hex"));
  return {
    signer_public_key: ecdh.getPublicKey("hex", "compressed"),
    signer_private_key: privateHex,
  };
}

/** Reads a JWT's claims without verifying it (we only read our own token's organization id). */
export function decodeJwtClaims(token: string): Record<string, unknown> {
  const part = token.split(".")[1];
  if (!part) return {};
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return {};
  }
}

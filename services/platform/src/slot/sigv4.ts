// services/platform/src/slot/sigv4.ts — AWS Signature Version 4, for the
// platform's calls to a slot service. Step 35.
//
// TODAY. When AWS credentials are configured, every request the platform sends
// to a slot service (`configProxy.ts`'s GET, `spinProxy.ts`'s POST — the only
// two) carries `X-Amz-Date`, `X-Amz-Content-Sha256` and an `Authorization`
// header computed here with node:crypto. With no credentials it adds nothing,
// and the request is byte-for-byte what it was before step 35. LATER: step 36
// points SLOT_SERVICES at Dragon Run's Lambda Function URL (auth AWS_IAM),
// which refuses anything unsigned; this file is what makes the platform's
// calls acceptable there. A second game needs no change here.
//
// WHY HERE, AND NOT IN A SHARED PACKAGE: only the platform calls slot services
// (§5: browser → platform → slot). Nothing else in the repository signs
// anything, so a package would have one consumer. It sits in `slot/`, beside
// the two files that call a slot service.
//
// WHY HAND-WRITTEN (the owner's choice 1): SigV4 is two hashes, four HMACs and
// some string assembly — node:crypto has all of it. The AWS SDK would be a
// large dependency for that, and the platform carries none of AWS otherwise.
//
// WHAT IT FOLLOWS — AWS's own pages (the step doc quotes them):
//   https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv-create-signed-request.html
//   https://docs.aws.amazon.com/lambda/latest/dg/urls-invocation.html
//   https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html
// and it is tested against AWS's published SigV4 test suite
// (awslabs/aws-c-auth, tests/aws-signing-test-suite/v4), never against itself.
//
// WHAT IT DOES NOT DO, ON PURPOSE: session tokens, credential refresh, query
// strings (no slot call has one — a URL with a query is REFUSED rather than
// signed by a rule nobody has tested), path normalisation (the platform builds
// both paths itself). Nothing speculative.
//
// THE SECRET IS NEVER LOGGED, and neither is an Authorization header. The one
// thing this file lets anyone print is `describeSigning`: on/off, the region,
// the service, and the LAST FOUR characters of the access key id.

import { createHash, createHmac } from 'node:crypto';

/** The SigV4 service name for a Lambda Function URL (owner's choice 3). */
export const SIGNING_SERVICE = 'lambda';

// ---------------------------------------------------------------------------
// THE ALGORITHM — pure. Same inputs, same signature. Tested against AWS's files.
// ---------------------------------------------------------------------------

export interface Credentials {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
}

export interface SignInput {
  readonly method: string;
  readonly url: URL;
  /** Headers the caller SENDS and wants signed (any case). `host` and the
   *  `x-amz-*` headers are added here and must not be passed. */
  readonly headers: Readonly<Record<string, string>>;
  /** THE EXACT BYTES that will be sent. Empty for a request with no body. */
  readonly body: Uint8Array;
  readonly credentials: Credentials;
  readonly region: string;
  readonly service: string;
  readonly now: Date;
  /** Send and sign `x-amz-content-sha256` (the owner's ruling for step 35). */
  readonly signBodyHeader: boolean;
}

export interface Signed {
  readonly canonicalRequest: string;
  readonly stringToSign: string;
  readonly signature: string;
  /** To add to the request, exactly as named. */
  readonly headers: Readonly<Record<string, string>>;
}

const sha256Hex = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string): Buffer => createHmac('sha256', key).update(data, 'utf8').digest();

/** AWS's UriEncode: every byte except A–Z a–z 0–9 - . _ ~ as %XX (uppercase). */
function uriEncode(text: string): string {
  // encodeURIComponent already leaves exactly the unreserved set plus ! ' ( ) *.
  return encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** "20150830T123600Z" and "20150830". */
function amzDates(now: Date): { dateTime: string; date: string } {
  const dateTime = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return { dateTime, date: dateTime.slice(0, 8) };
}

export function signV4(input: SignInput): Signed {
  if (input.url.search !== '') {
    throw new Error(
      `sigv4: refusing to sign ${input.url.pathname}${input.url.search} — this signer has no query-string ` +
        'canonicalisation, because no call to a slot service has a query. Add it with a test vector first.',
    );
  }
  const { dateTime, date } = amzDates(input.now);
  const payloadHash = sha256Hex(input.body);

  // THE HEADERS: lowercase names, values trimmed with inner runs of spaces
  // collapsed, sorted by name.
  const headers = new Map<string, string>();
  for (const [name, value] of Object.entries(input.headers)) {
    const lower = name.toLowerCase();
    if (lower === 'host' || lower === 'authorization' || lower.startsWith('x-amz-')) {
      throw new Error(`sigv4: '${name}' is set by the signer and must not be passed in`);
    }
    headers.set(lower, value.trim().replace(/\s+/g, ' '));
  }
  headers.set('host', input.url.host);
  headers.set('x-amz-date', dateTime);
  if (input.signBodyHeader) headers.set('x-amz-content-sha256', payloadHash);
  const names = [...headers.keys()].sort();
  const signedHeaders = names.join(';');

  // THE PATH: each segment URI-encoded, the slashes between them kept.
  const canonicalUri =
    input.url.pathname === '' ? '/' : input.url.pathname.split('/').map((s) => uriEncode(decodeURIComponent(s))).join('/');

  const canonicalRequest = [
    input.method.toUpperCase(),
    canonicalUri,
    '', // the query string — always empty here (refused above otherwise)
    ...names.map((n) => `${n}:${headers.get(n) ?? ''}`),
    '',
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${date}/${input.region}/${input.service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', dateTime, scope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${input.credentials.secretAccessKey}`, date);
  const kRegion = hmac(kDate, input.region);
  const kService = hmac(kRegion, input.service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  return {
    canonicalRequest,
    stringToSign,
    signature,
    headers: {
      'X-Amz-Date': dateTime,
      ...(input.signBodyHeader ? { 'X-Amz-Content-Sha256': payloadHash } : {}),
      Authorization:
        `AWS4-HMAC-SHA256 Credential=${input.credentials.accessKeyId}/${scope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

// ---------------------------------------------------------------------------
// THE CONFIGURATION — the owner's choices 2 and 3. Read once, from the environment.
// ---------------------------------------------------------------------------

export type Signing =
  | { readonly on: false }
  | { readonly on: true; readonly credentials: Credentials; readonly region: string };

export type SigningConfig = { readonly ok: true; readonly signing: Signing } | { readonly ok: false; readonly problem: string };

/**
 * ON only when AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are BOTH set (an
 * empty value counts as unset). One without the other is a mistake, and the
 * platform refuses to start rather than send unsigned requests a Function URL
 * would reject — FAIL CLOSED, like DATABASE_URL. With both, AWS_REGION is
 * required. Neither: signing is off.
 */
export function readSigning(env: Readonly<Record<string, string | undefined>>): SigningConfig {
  const set = (name: string): string | undefined => (env[name] === undefined || env[name] === '' ? undefined : env[name]);
  const accessKeyId = set('AWS_ACCESS_KEY_ID');
  const secretAccessKey = set('AWS_SECRET_ACCESS_KEY');
  const region = set('AWS_REGION');
  if (accessKeyId === undefined && secretAccessKey === undefined) return { ok: true, signing: { on: false } };
  if (secretAccessKey === undefined) {
    return { ok: false, problem: 'AWS_ACCESS_KEY_ID is set but AWS_SECRET_ACCESS_KEY is not' };
  }
  if (accessKeyId === undefined) {
    return { ok: false, problem: 'AWS_SECRET_ACCESS_KEY is set but AWS_ACCESS_KEY_ID is not' };
  }
  if (region === undefined) {
    return { ok: false, problem: 'AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are set but AWS_REGION is not' };
  }
  return { ok: true, signing: { on: true, credentials: { accessKeyId, secretAccessKey }, region } };
}

/** The boot line. The only place signing describes itself — and never the secret. */
export function describeSigning(signing: Signing): string {
  if (!signing.on) {
    return 'slot signing: OFF (AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY unset) — requests to slot services are unsigned';
  }
  return (
    `slot signing: ON · SigV4 · region ${signing.region} · service ${SIGNING_SERVICE} · ` +
    `access key …${signing.credentials.accessKeyId.slice(-4)}`
  );
}

/** This process's signing, from its environment. `index.ts` refuses to start if `ok` is false. */
export const SLOT_SIGNING: SigningConfig = readSigning(process.env);

// ---------------------------------------------------------------------------
// THE REQUEST — what `configProxy.ts` and `spinProxy.ts` hand to `fetch`.
// ---------------------------------------------------------------------------

/**
 * The `fetch` options for one call to a slot service (the caller adds its
 * `signal`). `json` is the body, ALREADY SERIALISED, or undefined for a GET.
 *
 * OFF: exactly the options each caller passed before step 35 — nothing for a
 * GET; method, `Content-Type` and the JSON string for a POST.
 *
 * ON: the JSON string becomes ONE buffer; that buffer is hashed, signed and
 * SENT. Nothing is serialised after signing — re-serialising is the classic
 * SigV4 bug, because the bytes on the wire then differ from the bytes hashed.
 */
export function slotRequestInit(
  method: 'GET' | 'POST',
  upstream: string,
  json: string | undefined,
  signing: Signing = SLOT_SIGNING.ok ? SLOT_SIGNING.signing : { on: false },
  now: Date = new Date(),
): RequestInit {
  const contentType: Record<string, string> = json === undefined ? {} : { 'Content-Type': 'application/json' };
  if (!signing.on) {
    return json === undefined ? {} : { method, headers: contentType, body: json };
  }
  const body = json === undefined ? new Uint8Array(0) : Buffer.from(json, 'utf8');
  const signed = signV4({
    method,
    url: new URL(upstream),
    headers: contentType,
    body,
    credentials: signing.credentials,
    region: signing.region,
    service: SIGNING_SERVICE,
    now,
    signBodyHeader: true,
  });
  return {
    method,
    headers: { ...contentType, ...signed.headers },
    ...(json === undefined ? {} : { body }),
  };
}

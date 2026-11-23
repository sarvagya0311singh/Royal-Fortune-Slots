// services/platform/test/sigv4.test.ts — the SigV4 signer against AWS's OWN
// published test suite. Step 35.
//
// TODAY. Two of AWS's vectors — a GET with no body and a POST with a body —
// checked at all three stages (canonical request, string to sign, signature),
// plus the configuration rules (fail closed) and the "off is unchanged" rule.
// LATER: step 36 measures the same signer against a real Function URL; these
// stay as the offline proof.
//
// WHERE THE EXPECTED VALUES COME FROM. Copied byte for byte from AWS's test
// suite — NEVER from running our signer:
//   https://github.com/awslabs/aws-c-auth/tree/f556deacd6e6d9dbf540ff00a9bf383688076874/tests/aws-signing-test-suite/v4
//   cases `get-vanilla` and `post-x-www-form-urlencoded` (files context.json,
//   request.txt, header-canonical-request.txt, header-string-to-sign.txt,
//   header-signature.txt). awslabs is AWS's own GitHub organisation; Apache-2.0.
//
// BREAK IT ON PURPOSE (step 35's proof b) — without editing this file:
//   RFS_SIGV4_BREAK=secret | date | region | body
// flips ONE character of that input before it reaches the signer. The vectors'
// expectations are untouched, so the vector tests must FAIL. (`body` changes
// the POST vector only; the GET vector has no body.) Unset, everything passes.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { describeSigning, readSigning, signV4, slotRequestInit } from '../src/slot/sigv4.ts';

// -- the deliberate break -----------------------------------------------------

const BREAK = process.env.RFS_SIGV4_BREAK ?? '';
if (!['', 'secret', 'date', 'region', 'body'].includes(BREAK)) {
  throw new Error(`RFS_SIGV4_BREAK='${BREAK}' — expected secret, date, region or body`);
}
if (BREAK !== '') console.log(`# RFS_SIGV4_BREAK=${BREAK}: one character of the ${BREAK} is flipped — the vectors MUST fail`);

/** The suite's context.json, with at most one character flipped. */
const SECRET = BREAK === 'secret' ? 'xJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY' : 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY';
const TIMESTAMP = BREAK === 'date' ? '2015-08-30T12:36:01Z' : '2015-08-30T12:36:00Z';
const REGION = BREAK === 'region' ? 'us-east-2' : 'us-east-1';
const POST_BODY = BREAK === 'body' ? 'Param1=value2' : 'Param1=value1';

const CONTEXT = {
  credentials: { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: SECRET },
  region: REGION,
  service: 'service',
  now: new Date(TIMESTAMP),
};

// -- AWS's vectors -------------------------------------------------------------

test('AWS vector get-vanilla — GET, no body (canonical request, string to sign, signature)', () => {
  const signed = signV4({
    ...CONTEXT,
    method: 'GET',
    url: new URL('https://example.amazonaws.com/'),
    headers: {},
    body: new Uint8Array(0),
    signBodyHeader: false, // context.json: "sign_body": false
  });
  // header-canonical-request.txt
  assert.equal(
    signed.canonicalRequest,
    [
      'GET',
      '/',
      '',
      'host:example.amazonaws.com',
      'x-amz-date:20150830T123600Z',
      '',
      'host;x-amz-date',
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    ].join('\n'),
  );
  // header-string-to-sign.txt
  assert.equal(
    signed.stringToSign,
    [
      'AWS4-HMAC-SHA256',
      '20150830T123600Z',
      '20150830/us-east-1/service/aws4_request',
      'bb579772317eb040ac9ed261061d46c1f17a8133879d6129b6e1c25292927e63',
    ].join('\n'),
  );
  // header-signature.txt
  assert.equal(signed.signature, '5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31');
  // header-signed-request.txt's Authorization line
  assert.equal(
    signed.headers.Authorization,
    'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, ' +
      'SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31',
  );
});

test('AWS vector post-x-www-form-urlencoded — POST WITH A BODY, x-amz-content-sha256 signed', () => {
  const signed = signV4({
    ...CONTEXT,
    method: 'POST',
    url: new URL('https://example.amazonaws.com/'),
    // request.txt's headers other than Host
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': '13' },
    body: Buffer.from(POST_BODY, 'utf8'),
    signBodyHeader: true, // context.json: "sign_body": true
  });
  // header-canonical-request.txt
  assert.equal(
    signed.canonicalRequest,
    [
      'POST',
      '/',
      '',
      'content-length:13',
      'content-type:application/x-www-form-urlencoded',
      'host:example.amazonaws.com',
      'x-amz-content-sha256:9095672bbd1f56dfc5b65f3e153adc8731a4a654192329106275f4c7b24d0b6e',
      'x-amz-date:20150830T123600Z',
      '',
      'content-length;content-type;host;x-amz-content-sha256;x-amz-date',
      '9095672bbd1f56dfc5b65f3e153adc8731a4a654192329106275f4c7b24d0b6e',
    ].join('\n'),
  );
  // header-string-to-sign.txt
  assert.equal(
    signed.stringToSign,
    [
      'AWS4-HMAC-SHA256',
      '20150830T123600Z',
      '20150830/us-east-1/service/aws4_request',
      'b1edd1d03544c25390e32085d55b57acc9a3961bb59415ff86c45c3d89d16cfb',
    ].join('\n'),
  );
  // header-signature.txt
  assert.equal(signed.signature, 'd3875051da38690788ef43de4db0d8f280229d82040bfac253562e56c3f20e0b');
  // header-signed-request.txt's x-amz-content-sha256 line
  assert.equal(signed.headers['X-Amz-Content-Sha256'], '9095672bbd1f56dfc5b65f3e153adc8731a4a654192329106275f4c7b24d0b6e');
});

// -- the configuration (the owner's choices 2 and 3) ---------------------------

test('signing is OFF with neither key, and ON only with both keys and a region', () => {
  assert.deepEqual(readSigning({}), { ok: true, signing: { on: false } });
  assert.deepEqual(readSigning({ AWS_REGION: 'eu-west-2' }), { ok: true, signing: { on: false } });
  assert.deepEqual(readSigning({ AWS_ACCESS_KEY_ID: 'AKIDTEST', AWS_SECRET_ACCESS_KEY: 's', AWS_REGION: 'eu-west-2' }), {
    ok: true,
    signing: { on: true, credentials: { accessKeyId: 'AKIDTEST', secretAccessKey: 's' }, region: 'eu-west-2' },
  });
});

test('FAIL CLOSED — one key without the other, or no region, is a refusal naming what is missing', () => {
  const only = (env: Record<string, string>): string => {
    const config = readSigning(env);
    assert.equal(config.ok, false);
    return config.ok ? '' : config.problem;
  };
  assert.match(only({ AWS_ACCESS_KEY_ID: 'AKIDTEST', AWS_REGION: 'eu-west-2' }), /AWS_SECRET_ACCESS_KEY is not/);
  assert.match(only({ AWS_SECRET_ACCESS_KEY: 's', AWS_REGION: 'eu-west-2' }), /AWS_ACCESS_KEY_ID is not/);
  assert.match(only({ AWS_ACCESS_KEY_ID: 'AKIDTEST', AWS_SECRET_ACCESS_KEY: 's' }), /AWS_REGION is not/);
  // An EMPTY value counts as unset: `AWS_SECRET_ACCESS_KEY=` is not a secret.
  assert.match(only({ AWS_ACCESS_KEY_ID: 'AKIDTEST', AWS_SECRET_ACCESS_KEY: '', AWS_REGION: 'eu-west-2' }), /AWS_SECRET_ACCESS_KEY is not/);
});

test('the boot line names the last four of the key id and NEVER the secret', () => {
  const line = describeSigning({
    on: true,
    credentials: { accessKeyId: 'AKIDEXAMPLE1234', secretAccessKey: 'THE-SECRET-VALUE' },
    region: 'eu-west-2',
  });
  assert.match(line, /ON .* region eu-west-2 .* service lambda .* …1234$/);
  assert.equal(line.includes('THE-SECRET-VALUE'), false);
  assert.equal(line.includes('AKIDEXAMPLE1234'), false);
});

// -- the request the proxies send -----------------------------------------------

test('OFF: the fetch options are exactly what the two calls passed before step 35', () => {
  assert.deepEqual(slotRequestInit('GET', 'http://slot:4100/slot/dragon-run/config', undefined, { on: false }), {});
  assert.deepEqual(slotRequestInit('POST', 'http://slot:4100/slot/dragon-run/spin', '{"schemaVersion":1,"betLevel":2}', { on: false }), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"schemaVersion":1,"betLevel":2}',
  });
});

test('ON: the body SENT is the body HASHED — one buffer, serialised once', () => {
  const json = '{"schemaVersion":1,"betLevel":2}';
  const init = slotRequestInit(
    'POST',
    'http://slot:4100/slot/dragon-run/spin',
    json,
    { on: true, credentials: { accessKeyId: 'AKIDTEST', secretAccessKey: 's' }, region: 'eu-west-2' },
    new Date('2026-11-22T10:00:00Z'),
  );
  const headers = init.headers as Record<string, string>;
  const sent = init.body as Uint8Array;
  assert.equal(Buffer.from(sent).toString('utf8'), json);
  assert.equal(headers['X-Amz-Content-Sha256'], createHash('sha256').update(sent).digest('hex'));
  assert.match(headers.Authorization ?? '', /^AWS4-HMAC-SHA256 Credential=AKIDTEST\/20261122\/eu-west-2\/lambda\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/);
  assert.equal(headers['X-Amz-Date'], '20261122T100000Z');
});

test('a URL with a query string is REFUSED, not signed by an untested rule', () => {
  assert.throws(
    () => slotRequestInit('GET', 'http://slot:4100/slot/dragon-run/config?x=1', undefined, {
      on: true,
      credentials: { accessKeyId: 'AKIDTEST', secretAccessKey: 's' },
      region: 'eu-west-2',
    }),
    /no query-string canonicalisation/,
  );
});

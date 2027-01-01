import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { verifyFirebaseIdToken } from '../../api/_billing.mjs';

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const PROJECT_ID = 'inductive-root-b3zd3';
const KID = 'test-kid-1';

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function signJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  key = privateKey
): string {
  const headerB64 = toBase64Url(JSON.stringify(header));
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${headerB64}.${payloadB64}`);
  signer.end();
  const sigB64 = toBase64Url(signer.sign(key));
  return `${headerB64}.${payloadB64}.${sigB64}`;
}

test('verifyFirebaseIdToken accepts valid RS256 Firebase ID tokens', async () => {
  const nowSec = 1_800_000_000;
  const token = signJwt(
    { alg: 'RS256', kid: KID, typ: 'JWT' },
    {
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user_abc_123',
      user_id: 'user_abc_123',
      email: 'verified@example.com',
      email_verified: true,
      iat: nowSec - 10,
      auth_time: nowSec - 10,
      exp: nowSec + 3600,
    }
  );

  const decoded = await verifyFirebaseIdToken(token, {
    projectId: PROJECT_ID,
    certsMap: { [KID]: publicPem },
    nowSec,
  });

  assert.equal(decoded.sub, 'user_abc_123');
  assert.equal(decoded.email, 'verified@example.com');
  assert.equal(decoded.email_verified, true);
});

test('verifyFirebaseIdToken rejects expired, wrong-aud, wrong-alg, and tampered tokens', async () => {
  const nowSec = 1_800_000_000;
  const basePayload = {
    aud: PROJECT_ID,
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    sub: 'user_abc_123',
    email: 'verified@example.com',
    email_verified: true,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
    exp: nowSec + 3600,
  };

  // Expired
  const expired = signJwt(
    { alg: 'RS256', kid: KID },
    { ...basePayload, exp: nowSec - 1 }
  );
  await assert.rejects(() =>
    verifyFirebaseIdToken(expired, {
      projectId: PROJECT_ID,
      certsMap: { [KID]: publicPem },
      nowSec,
    })
  );

  // Wrong audience
  const wrongAud = signJwt(
    { alg: 'RS256', kid: KID },
    { ...basePayload, aud: 'other-project' }
  );
  await assert.rejects(() =>
    verifyFirebaseIdToken(wrongAud, {
      projectId: PROJECT_ID,
      certsMap: { [KID]: publicPem },
      nowSec,
    })
  );

  // Wrong issuer
  const wrongIss = signJwt(
    { alg: 'RS256', kid: KID },
    { ...basePayload, iss: 'https://securetoken.google.com/other-project' }
  );
  await assert.rejects(() =>
    verifyFirebaseIdToken(wrongIss, {
      projectId: PROJECT_ID,
      certsMap: { [KID]: publicPem },
      nowSec,
    })
  );

  // Wrong algorithm
  const wrongAlg = signJwt({ alg: 'HS256', kid: KID }, basePayload);
  await assert.rejects(() =>
    verifyFirebaseIdToken(wrongAlg, {
      projectId: PROJECT_ID,
      certsMap: { [KID]: publicPem },
      nowSec,
    })
  );

  // Tampered payload
  const valid = signJwt({ alg: 'RS256', kid: KID }, basePayload);
  const [h, , s] = valid.split('.');
  const tamperedPayload = toBase64Url(
    JSON.stringify({ ...basePayload, sub: 'attacker_uid' })
  );
  await assert.rejects(() =>
    verifyFirebaseIdToken(`${h}.${tamperedPayload}.${s}`, {
      projectId: PROJECT_ID,
      certsMap: { [KID]: publicPem },
      nowSec,
    })
  );

  // Wrong signing key
  const { privateKey: otherKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const wrongSig = signJwt({ alg: 'RS256', kid: KID }, basePayload, otherKey);
  await assert.rejects(() =>
    verifyFirebaseIdToken(wrongSig, {
      projectId: PROJECT_ID,
      certsMap: { [KID]: publicPem },
      nowSec,
    })
  );
});

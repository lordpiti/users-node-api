const test = require('node:test');
const assert = require('node:assert/strict');
const {
  encryptCredentials,
  decryptCredentials,
  parseEncryptionKey
} = require('../services/trading212-credential-cipher');

const TEST_KEY_BYTES = Buffer.from(Array.from({ length: 32 }, (_, i) => i));
const TEST_KEY_BASE64 = TEST_KEY_BYTES.toString('base64');
const TEST_IV = Buffer.from(Array.from({ length: 12 }, (_, i) => i));
const TEST_USER_ID = '507f1f77bcf86cd799439011';

// Shared interoperability vector with Trading212Test.Tests/Trading212CredentialCipherTests.cs.
const VECTOR = {
  apiKey: 'demo-key',
  apiSecret: 'demo-secret',
  expected: {
    algorithm: 'aes-256-gcm',
    iv: 'AAECAwQFBgcICQoL',
    tag: 'J7quFKR3c7NXOUsrd5tEKA==',
    ciphertext: 'PCC3a6yup2Kve7Xv1IQXQOiz/hbcWT4MUTSA5m8MdJA7MsqZwq4/6xHHDYj8pVU='
  }
};

test('parseEncryptionKey requires a Base64 32-byte key', () => {
  assert.throws(() => parseEncryptionKey(''), /required/);
  assert.throws(() => parseEncryptionKey('not-base64'), /32-byte/);
  assert.throws(
    () => parseEncryptionKey(Buffer.alloc(31).toString('base64')),
    /32-byte/
  );
  assert.deepEqual(parseEncryptionKey(TEST_KEY_BASE64), TEST_KEY_BYTES);
});

test('encrypt matches the shared AES-256-GCM interoperability vector', () => {
  const encrypted = encryptCredentials({
    userObjectId: TEST_USER_ID,
    apiKey: VECTOR.apiKey,
    apiSecret: VECTOR.apiSecret,
    key: TEST_KEY_BYTES,
    iv: TEST_IV
  });

  assert.deepEqual(encrypted, VECTOR.expected);
});

test('decrypt decrypts the shared vector', () => {
  const payload = decryptCredentials({
    userObjectId: TEST_USER_ID,
    document: VECTOR.expected,
    key: TEST_KEY_BYTES
  });

  assert.deepEqual(payload, {
    apiKey: VECTOR.apiKey,
    apiSecret: VECTOR.apiSecret
  });
});

test('encrypt/decrypt round-trips with a random IV', () => {
  const encrypted = encryptCredentials({
    userObjectId: TEST_USER_ID,
    apiKey: 'key-123',
    apiSecret: 'secret-456',
    key: TEST_KEY_BYTES
  });

  assert.equal(encrypted.iv.length, 16);
  assert.deepEqual(
    decryptCredentials({
      userObjectId: TEST_USER_ID,
      document: encrypted,
      key: TEST_KEY_BYTES
    }),
    { apiKey: 'key-123', apiSecret: 'secret-456' }
  );
});

test('decrypt rejects ciphertext moved to another user or tampered with', () => {
  const encrypted = encryptCredentials({
    userObjectId: TEST_USER_ID,
    apiKey: 'key-123',
    apiSecret: 'secret-456',
    key: TEST_KEY_BYTES
  });

  assert.throws(() =>
    decryptCredentials({
      userObjectId: '507f1f77bcf86cd799439012',
      document: encrypted,
      key: TEST_KEY_BYTES
    })
  );

  const tampered = {
    ...encrypted,
    tag: Buffer.alloc(16).toString('base64')
  };
  assert.throws(() =>
    decryptCredentials({
      userObjectId: TEST_USER_ID,
      document: tampered,
      key: TEST_KEY_BYTES
    })
  );
});

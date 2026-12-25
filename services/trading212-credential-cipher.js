const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const AAD_PREFIX = 'trading212-credentials:v1:';
const ENV_KEY_NAME = 'TRADING212_CREDENTIALS_ENCRYPTION_KEY';

const parseEncryptionKey = (rawValue = process.env[ENV_KEY_NAME]) => {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!raw) {
    throw new Error(`${ENV_KEY_NAME} is required to store Trading 212 credentials.`);
  }

  const key = Buffer.from(raw, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `${ENV_KEY_NAME} must be a Base64-encoded 32-byte (256-bit) key.`
    );
  }

  return key;
};

const buildAad = (userObjectId) =>
  Buffer.from(`${AAD_PREFIX}${String(userObjectId)}`, 'utf8');

const encryptCredentials = ({
  userObjectId,
  apiKey,
  apiSecret,
  key = parseEncryptionKey(),
  iv = crypto.randomBytes(IV_BYTES)
}) => {
  if (iv.length !== IV_BYTES) {
    throw new Error(`AES-256-GCM requires a ${IV_BYTES}-byte IV.`);
  }

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_BYTES
  });
  cipher.setAAD(buildAad(userObjectId));

  const plaintext = Buffer.from(JSON.stringify({ apiKey, apiSecret }), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    algorithm: ALGORITHM,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ciphertext.toString('base64')
  };
};

const decryptCredentials = ({
  userObjectId,
  document,
  key = parseEncryptionKey()
}) => {
  if (!document || document.algorithm !== ALGORITHM) {
    throw new Error('Unsupported Trading 212 credential encryption algorithm.');
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(document.iv, 'base64'),
    { authTagLength: TAG_BYTES }
  );
  decipher.setAAD(buildAad(userObjectId));
  decipher.setAuthTag(Buffer.from(document.tag, 'base64'));

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(document.ciphertext, 'base64')),
    decipher.final()
  ]);
  const payload = JSON.parse(plaintext.toString('utf8'));

  if (typeof payload.apiKey !== 'string' || typeof payload.apiSecret !== 'string') {
    throw new Error('Invalid Trading 212 credential payload.');
  }

  return { apiKey: payload.apiKey, apiSecret: payload.apiSecret };
};

module.exports = {
  ALGORITHM,
  IV_BYTES,
  TAG_BYTES,
  ENV_KEY_NAME,
  parseEncryptionKey,
  buildAad,
  encryptCredentials,
  decryptCredentials
};

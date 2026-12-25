const Trading212Credential = require('../models/trading212-credential');
const {
  encryptCredentials,
  parseEncryptionKey
} = require('./trading212-credential-cipher');

// Fails fast at startup when the shared encryption key is missing or invalid.
const loadEncryptionKey = () => parseEncryptionKey();

const saveCredentials = async (userObjectId, apiKey, apiSecret) => {
  const encrypted = encryptCredentials({
    userObjectId: userObjectId.toString(),
    apiKey,
    apiSecret
  });
  const now = new Date();

  try {
    await Trading212Credential.findOneAndUpdate(
      { userObjectId },
      {
        $set: {
          algorithm: encrypted.algorithm,
          iv: encrypted.iv,
          tag: encrypted.tag,
          ciphertext: encrypted.ciphertext,
          updatedAt: now
        },
        $setOnInsert: {
          userObjectId,
          createdAt: now
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    // Two concurrent first-time saves can race on the unique userObjectId
    // index; the second writer retries as a normal update.
    if (error && error.code === 11000) {
      await Trading212Credential.findOneAndUpdate(
        { userObjectId },
        {
          $set: {
            algorithm: encrypted.algorithm,
            iv: encrypted.iv,
            tag: encrypted.tag,
            ciphertext: encrypted.ciphertext,
            updatedAt: now
          }
        }
      );
      return;
    }

    throw error;
  }
};

module.exports = {
  loadEncryptionKey,
  saveCredentials
};

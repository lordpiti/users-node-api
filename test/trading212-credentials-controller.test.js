const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

// Stub the Mongoose-backed modules so the controller validation and response
// handling can be tested without installing dependencies or connecting to MongoDB.
const fakeCredentialService = {
  saveCredentials: async () => {}
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../models/user' || request === '../models/topsquad') {
    return {};
  }

  if (request === '../services/user-service') {
    return {};
  }

  if (request === '../services/trading212-credential-service') {
    return fakeCredentialService;
  }

  return originalLoad.call(this, request, parent, isMain);
};

const adminController = require('../controllers/admin');
Module._load = originalLoad;

const createResponse = () => ({
  statusCode: 200,
  body: undefined,
  status(code) {
    this.statusCode = code;
    return this;
  },
  send(body) {
    this.body = body;
    return this;
  }
});

test.afterEach(() => {
  fakeCredentialService.saveCredentials = async () => {};
});

test('PUT /user/Trading212Credentials stores credentials as provided and returns 204', async () => {
  const calls = [];
  fakeCredentialService.saveCredentials = async (userObjectId, apiKey, apiSecret) => {
    calls.push({ userObjectId, apiKey, apiSecret });
  };
  const res = createResponse();
  const req = {
    body: { apiKey: '  key-123  ', apiSecret: '  secret-456  ' },
    authenticatedUser: { _id: '507f1f77bcf86cd799439011' }
  };

  await adminController.putTrading212Credentials(req, res);

  assert.equal(res.statusCode, 204);
  assert.equal(res.body, undefined);
  assert.deepEqual(calls, [
    {
      userObjectId: '507f1f77bcf86cd799439011',
      apiKey: '  key-123  ',
      apiSecret: '  secret-456  '
    }
  ]);
});

test('PUT /user/Trading212Credentials rejects missing or whitespace-only fields with 400', async () => {
  let saved = false;
  fakeCredentialService.saveCredentials = async () => {
    saved = true;
  };

  for (const body of [
    {},
    { apiKey: 'key' },
    { apiSecret: 'secret' },
    { apiKey: '   ', apiSecret: 'secret' },
    { apiKey: 'key', apiSecret: '   ' },
    { apiKey: 123, apiSecret: 'secret' }
  ]) {
    const res = createResponse();
    await adminController.putTrading212Credentials(
      { body, authenticatedUser: { _id: '507f1f77bcf86cd799439011' } },
      res
    );

    assert.equal(res.statusCode, 400);
  }

  assert.equal(saved, false);
});

test('PUT /user/Trading212Credentials rejects credentials longer than 1024 characters', async () => {
  let saved = false;
  fakeCredentialService.saveCredentials = async () => {
    saved = true;
  };
  const res = createResponse();

  await adminController.putTrading212Credentials(
    {
      body: { apiKey: 'a'.repeat(1025), apiSecret: 'secret' },
      authenticatedUser: { _id: '507f1f77bcf86cd799439011' }
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.equal(saved, false);
});

test('PUT /user/Trading212Credentials does not leak credentials on storage failure', async () => {
  fakeCredentialService.saveCredentials = async () => {
    throw new Error('mongo failed with key-123/secret-456');
  };
  const res = createResponse();

  await adminController.putTrading212Credentials(
    {
      body: { apiKey: 'key-123', apiSecret: 'secret-456' },
      authenticatedUser: { _id: '507f1f77bcf86cd799439011' }
    },
    res
  );

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, {
    detail: 'Could not save Trading 212 credentials.'
  });
});

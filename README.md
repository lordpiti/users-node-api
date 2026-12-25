# users-node-api

API written in Node.js which access a mongodb database using Mongoose in order to store and grab authentication data from Google or Facebook APIs.

## Authentication tokens

The login endpoints issue tokens compatible with the .NET Football API:

- 32 random bytes encoded as Base64Url.
- Only the SHA-256 hash is stored, in the `tokenHash` field (standard Base64, matching `TokenHasher` in .NET).
- The expiration instant is stored in `tokenExpiresAt`.
- Tokens rotate on every successful login.
- The lifetime is configured with `TOKEN_LIFETIME_DAYS` (default `30`).

The Node API and the .NET API must share the same MongoDB database and `users` collection for the tokens to be accepted by the .NET API.

The response also keeps `userId` for backward compatibility with existing clients; new clients should read `token` and `tokenExpiresAt`.

### Logout

`POST /user/Logout` requires the token in the `Authorization: Bearer <token>` header (the legacy `access-token` header is also accepted). It removes `tokenHash` and `tokenExpiresAt` from the user document, so the token stops working immediately on both the Node and the .NET API.

- `204 No Content` when the token was revoked.
- `401 Unauthorized` when the token is missing, already revoked or unknown.

## Trading 212 credentials

`PUT /user/Trading212Credentials` saves the authenticated user's Trading 212 API key and secret, encrypted at rest with AES-256-GCM, in the `trading212_credentials` collection of the shared MongoDB database (one document per user, referenced by `userObjectId` to `users._id`). The .NET API reads and decrypts the same documents to call Trading 212 on behalf of that user.

- Requires `Authorization: Bearer <token>` (the legacy `access-token` header is also accepted). The user is always resolved from the token; the body has no user id.
- Request body: `{ "apiKey": "...", "apiSecret": "..." }`. Both must be non-empty strings of at most 1024 characters and are stored as provided. Credentials are not validated against Trading 212 at save time.
- Responses: `204 No Content` on success, `400 Bad Request` for invalid input, `401 Unauthorized` for a missing/invalid/expired/revoked token.
- Credentials are never returned by any endpoint and are never logged. There are no read or delete endpoints.

### Encryption configuration

Set `TRADING212_CREDENTIALS_ENCRYPTION_KEY` to a Base64-encoded 32-byte (256-bit) key in the same environment as the .NET API (`Trading212Credentials__EncryptionKey`). The API fails at startup if the variable is missing or invalid. Generate one with `openssl rand -base64 32`.

- Algorithm: AES-256-GCM (`algorithm: "aes-256-gcm"`), 12-byte random IV, 16-byte authentication tag.
- AAD: `trading212-credentials:v1:<userObjectId hex>` (binds the ciphertext to its user).
- Stored document fields: `userObjectId`, `algorithm`, `iv`, `tag`, `ciphertext`, `createdAt`, `updatedAt` (all binary values Base64-encoded).
- Plaintext payload: compact JSON `{"apiKey":"...","apiSecret":"..."}` (UTF-8).
- Saving again replaces the ciphertext and `updatedAt`; the .NET API includes `updatedAt` in its cache keys, so cached Trading 212 responses are invalidated for that user.

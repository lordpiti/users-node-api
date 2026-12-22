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

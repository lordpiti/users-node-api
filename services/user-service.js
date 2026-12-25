const axios = require('axios');
const crypto = require('crypto');
const User = require('../models/user');
const TopSquad = require('../models/topsquad');

const DEFAULT_TOKEN_LIFETIME_DAYS = 30;
const configuredTokenLifetimeDays = Number.parseInt(
  process.env.TOKEN_LIFETIME_DAYS,
  10
);

const TOKEN_LIFETIME_DAYS =
  configuredTokenLifetimeDays > 0
    ? configuredTokenLifetimeDays
    : DEFAULT_TOKEN_LIFETIME_DAYS;

const generateToken = () => crypto.randomBytes(32).toString('base64url');

// Must match the .NET TokenHasher: SHA-256 with standard Base64 output.
const hashToken = (token) =>
  crypto.createHash('sha256').update(token, 'utf8').digest('base64');

const issueToken = () => {
  const token = generateToken();

  return {
    token,
    tokenHash: hashToken(token),
    tokenExpiresAt: new Date(
      Date.now() + TOKEN_LIFETIME_DAYS * 24 * 60 * 60 * 1000
    )
  };
};

const buildProviderUser = (authenticationType, response) => {
  if (authenticationType === 2) {
    return {
      userId: response.data.sub,
      email: response.data.email,
      name: response.data.name,
      isVerified: true,
      authenticationType,
      role: 'User'
    };
  }

  return {
    userId: response.data.id,
    email: response.data.email,
    name: response.data.name,
    isVerified: true,
    authenticationType,
    role: 'User'
  };
};

exports.loginUser = async (userId, accessToken, authenticationType, callback) => {
  const googleTokenUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${accessToken}`;
  const facebookVerifyTokenEndPoint = `https://graph.facebook.com/me?access_token=${accessToken}&fields=email,name`;

  try {
    const providerResponse =
      authenticationType === 2
        ? await axios.get(googleTokenUrl)
        : await axios.get(facebookVerifyTokenEndPoint);

    const providerUser = buildProviderUser(authenticationType, providerResponse);

    if (!providerUser.email) {
      callback(null);
      return;
    }

    const issuedToken = issueToken();
    let user = await User.findOne({
      email: providerUser.email,
      authenticationType
    });

    if (user) {
      user.userId = providerUser.userId;
      user.name = providerUser.name;
      user.role = user.role || 'User';
      user.tokenHash = issuedToken.tokenHash;
      user.tokenExpiresAt = issuedToken.tokenExpiresAt;

      await user.save();

      // Remove the legacy plaintext token left by older deployments.
      await User.updateOne({ _id: user._id }, { $unset: { token: 1 } });
    } else {
      user = new User({
        ...providerUser,
        tokenHash: issuedToken.tokenHash,
        tokenExpiresAt: issuedToken.tokenExpiresAt
      });

      await user.save();
    }

    callback({
      id: user.userId,
      userId: user.userId,
      email: user.email,
      name: user.name,
      isVerified: true,
      authenticationType: user.authenticationType,
      role: user.role,
      token: issuedToken.token,
      tokenExpiresAt: issuedToken.tokenExpiresAt.toISOString()
    });
  } catch (error) {
    console.log(error.message);
    callback(null);
  }
};

exports.checkAccess = (accessToken, authenticationType, callback) => {
  if (!accessToken) {
    callback(null);
    return;
  }

  User.findOne(
    { tokenHash: hashToken(accessToken), authenticationType },
    function (err, doc) {
      if (
        err ||
        !doc ||
        !doc.tokenExpiresAt ||
        doc.tokenExpiresAt <= new Date()
      ) {
        callback(null);
        return;
      }

      callback({
        userId: doc.userId,
        email: doc.email,
        name: doc.name,
        authenticationType: doc.authenticationType,
        role: doc.role
      });
    }
  );
};

// Resolves the authenticated user for any authentication type. Used by
// endpoints that need the current user's identity, such as saving their
// Trading 212 credentials.
exports.findUserByAccessToken = (accessToken, callback) => {
  if (!accessToken) {
    callback(null);
    return;
  }

  User.findOne(
    {
      tokenHash: hashToken(accessToken),
      tokenExpiresAt: { $gt: new Date() }
    },
    function (err, doc) {
      callback(!err && doc ? doc : null);
    }
  );
};

// Invalidates the token on the server so a copied token cannot be reused after
// logout. Both fields are removed, matching the .NET revocation behaviour.
exports.logoutUser = async (accessToken, callback) => {
  if (!accessToken) {
    callback(false);
    return;
  }

  try {
    const result = await User.updateOne(
      { tokenHash: hashToken(accessToken) },
      { $unset: { tokenHash: 1, tokenExpiresAt: 1 } }
    );

    callback(result.matchedCount > 0);
  } catch (error) {
    console.log(error.message);
    callback(false);
  }
};

exports.findAllUsers = (callback) => {
  User.find((err, users) => {
    callback(users || []);
  });
};

exports.findAllTopSquads = (callback) => {
  TopSquad.find((err, topSquads) => {
    callback(topSquads || []);
  });
};

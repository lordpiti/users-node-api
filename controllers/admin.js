const User = require('../models/user');
const TopSquad = require('../models/topsquad');
const userService = require('../services/user-service');
const trading212CredentialService = require('../services/trading212-credential-service');

const MAX_CREDENTIAL_LENGTH = 1024;

exports.postAddUser = (req, res, next) => {
  console.log(req.body);
  const email = req.body.email;
  const userId = req.body.userId;
  const authenticationType = req.body.authenticationType;
  const name = req.body.name;
  const role = req.body.role;
  const user = new User({
    email: email,
    userId: userId,
    name: name,
    role: role,
    authenticationType: authenticationType,
  });
  user
    .save()
    .then((result) => {
      console.log(result);
      console.log('Created User');
    })
    .catch((err) => {
      console.log(err);
    });
};

exports.loginGoogle = async (req, res, next) => {
  const userId = req.body.userId;
  const accessToken = req.body.accessToken;

  await userService.loginUser(userId, accessToken, 2, (doc) => {
    if (!doc) {
      res.status(401).send({ detail: 'Google login failed' });
      return;
    }

    res.send(doc);
  });
};

exports.loginFacebook = async (req, res, next) => {
  const userId = req.body.userId;
  const accessToken = req.body.accessToken;

  await userService.loginUser(userId, accessToken, 1, (doc) => {
    if (!doc) {
      res.status(401).send({ detail: 'Facebook login failed' });
      return;
    }

    res.send(doc);
  });
};

const getAccessToken = (req) => {
  const authorization = req.headers.authorization || '';
  const bearerToken = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : null;

  return bearerToken || req.headers['access-token'];
};

exports.checkAccess = (req, res, next) => {
  userService.checkAccess(getAccessToken(req), 2, (doc) => {
    if (doc) {
      next();
    } else res.status(403).send({ detail: 'access denied' });
  });
};

exports.logout = async (req, res, next) => {
  await userService.logoutUser(getAccessToken(req), (revoked) => {
    if (!revoked) {
      res.status(401).send({ detail: 'Logout failed' });
      return;
    }

    res.status(204).send();
  });
};

exports.requireAuthenticatedUser = (req, res, next) => {
  userService.findUserByAccessToken(getAccessToken(req), (user) => {
    if (!user) {
      res.status(401).send({ detail: 'A valid bearer token is required' });
      return;
    }

    req.authenticatedUser = user;
    next();
  });
};

exports.putTrading212Credentials = async (req, res, next) => {
  const rawApiKey = req.body && req.body.apiKey;
  const rawApiSecret = req.body && req.body.apiSecret;
  const apiKey = typeof rawApiKey === 'string' ? rawApiKey : '';
  const apiSecret = typeof rawApiSecret === 'string' ? rawApiSecret : '';

  if (!apiKey.trim() || !apiSecret.trim()) {
    res.status(400).send({
      detail: 'Both apiKey and apiSecret are required.'
    });
    return;
  }

  if (
    apiKey.length > MAX_CREDENTIAL_LENGTH ||
    apiSecret.length > MAX_CREDENTIAL_LENGTH
  ) {
    res.status(400).send({
      detail: `apiKey and apiSecret must be at most ${MAX_CREDENTIAL_LENGTH} characters.`
    });
    return;
  }

  try {
    await trading212CredentialService.saveCredentials(
      req.authenticatedUser._id,
      apiKey,
      apiSecret
    );
    res.status(204).send();
  } catch (error) {
    console.log('Failed to save Trading 212 credentials');
    res.status(500).send({
      detail: 'Could not save Trading 212 credentials.'
    });
  }
};

exports.getAllUsers = (req, res, next) => {
  userService.findAllUsers((users) => {
    res.send(
      users.map((user) => ({
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        authenticationType: user.authenticationType,
      }))
    );
  });
};

exports.postCreateTopSquad = (req, res, next) => {
  // console.log(req.body);
  const topSquad = new TopSquad(req.body);
  // {
  //   userId: 'test',
  //   squad: [{ id: '1', positionCode: 1 }, { id: '2', positionCode: 2 }],
  // }
  topSquad
    .save()
    .then((result) => {
      // console.log(result);
      console.log('Created squad');
      res.send(result);
    })
    .catch((err) => {
      console.log(err);
    });
};

exports.getAllTopSquads = (req, res, next) => {
  userService.findAllTopSquads((topSquads) => {
    res.send(topSquads);
  });
};

// exports.getEditProduct = (req, res, next) => {
//   const editMode = req.query.edit;
//   if (!editMode) {
//     return res.redirect('/');
//   }
//   const prodId = req.params.productId;
//   Product.findById(prodId)
//     // Product.findById(prodId)
//     .then(product => {
//       if (!product) {
//         return res.redirect('/');
//       }
//       res.render('admin/edit-product', {
//         pageTitle: 'Edit Product',
//         path: '/admin/edit-product',
//         editing: editMode,
//         product: product
//       });
//     })
//     .catch(err => console.log(err));
// };

// exports.postEditProduct = (req, res, next) => {
//   const prodId = req.body.productId;
//   const updatedTitle = req.body.title;
//   const updatedPrice = req.body.price;
//   const updatedImageUrl = req.body.imageUrl;
//   const updatedDesc = req.body.description;

//   const product = new Product(
//     updatedTitle,
//     updatedPrice,
//     updatedDesc,
//     updatedImageUrl,
//     prodId
//   );
//   product
//     .save()
//     .then(result => {
//       console.log('UPDATED PRODUCT!');
//       res.redirect('/admin/products');
//     })
//     .catch(err => console.log(err));
// };

// exports.getProducts = (req, res, next) => {
//   Product.fetchAll()
//     .then(products => {
//       res.render('admin/products', {
//         prods: products,
//         pageTitle: 'Admin Products',
//         path: '/admin/products'
//       });
//     })
//     .catch(err => console.log(err));
// };

// exports.postDeleteProduct = (req, res, next) => {
//   const prodId = req.body.productId;
//   Product.deleteById(prodId)
//     .then(() => {
//       console.log('DESTROYED PRODUCT');
//       res.redirect('/admin/products');
//     })
//     .catch(err => console.log(err));
// };

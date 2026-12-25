const mongoose = require('mongoose');

const Schema = mongoose.Schema;

const trading212CredentialSchema = new Schema({
  userObjectId: {
    type: Schema.Types.ObjectId,
    required: true,
    unique: true
  },
  algorithm: {
    type: String,
    required: true
  },
  iv: {
    type: String,
    required: true
  },
  tag: {
    type: String,
    required: true
  },
  ciphertext: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    required: true
  },
  updatedAt: {
    type: Date,
    required: true
  }
}, {
  collection: 'trading212_credentials'
});

module.exports = mongoose.model('Trading212Credential', trading212CredentialSchema);

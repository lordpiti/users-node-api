const mongoose = require('mongoose');

const Schema = mongoose.Schema;

const userSchema = new Schema({
  email: {
    type: String,
    required: true
  },
  userId: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  role: {
    type: String,
    required: true
  },
  authenticationType: {
    type: Number,
    required: true
  },
  // Compatible with the .NET Football API token model.
  tokenHash: {
    type: String
  },
  tokenExpiresAt: {
    type: Date
  }
});

userSchema.index({ tokenHash: 1 }, { unique: true, sparse: true });
userSchema.index({ email: 1, authenticationType: 1 });

module.exports = mongoose.model('User', userSchema);

const mongoose = require('mongoose');
const config = require('../config');
const { checkUrl } = require('../lib/url');

const lienSchema = new mongoose.Schema(
  {
    href: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
      validate: {
        validator: (value) => checkUrl(value, config.allowedTlds).ok,
        message: (props) => `URL refusée : ${checkUrl(props.value, config.allowedTlds).reason}`,
      },
    },
    description: { type: String, default: '', maxlength: 1000 },
    motsClefs: [{ type: String, trim: true, maxlength: 50 }],
    clicNum: { type: Number, default: 0 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    video: { type: Boolean, default: false },
    favoris: { type: Boolean, default: false },
    favicon: String,
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

// Pas deux fois le même lien pour un même utilisateur.
lienSchema.index({ user: 1, href: 1 }, { unique: true });
lienSchema.index({ user: 1, favoris: 1 });

module.exports = mongoose.model('liens', lienSchema);

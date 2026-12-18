const mongoose = require('mongoose');

const rubriqueSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    liens: [{ type: mongoose.Schema.Types.ObjectId, ref: 'liens' }],
    position: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

// Un nom de rubrique est unique par utilisateur (remplace le findOne préalable).
rubriqueSchema.index({ user: 1, name: 1 }, { unique: true });
rubriqueSchema.index({ user: 1, position: 1 });

module.exports = mongoose.model('rubriques', rubriqueSchema);

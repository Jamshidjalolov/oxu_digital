const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  month: { type: String, required: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
schema.index({ teacher: 1, month: 1 }, { unique: true });
module.exports = mongoose.model('MonthlySalary', schema);

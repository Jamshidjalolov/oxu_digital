const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  points: { type: Number, min: 0, max: 10, default: 0 },
  category: { type: String, enum: ['', 'pedagogical', 'e_otm', 'professor', 'lessons', 'nb_platform', 'mentoring', 'open_lesson'], default: '' },
  percent: { type: Number, min: 0, max: 10, default: 0 },
  reason: { type: String, trim: true, minlength: 10, maxlength: 1000, required: true },
  month: { type: String, match: /^20\d{2}-(0[1-9]|1[0-2])$/, required: true },
  status: { type: String, enum: ['approved', 'rejected'], default: 'approved' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
schema.index({ teacher: 1, month: 1, createdAt: -1 });
module.exports = mongoose.model('KpiPenalty', schema);

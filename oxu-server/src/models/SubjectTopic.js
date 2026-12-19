const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  semester: { type: String, required: true },
  title: { type: String, required: true, trim: true, maxlength: 300 },
  kind: { type: String, enum: ['lecture', 'practice', 'lab', 'seminar'], required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resource: { name: String, title: String, data: { type: String, select: false }, uploadedAt: Date, uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } },
}, { timestamps: true });
schema.index({ subject: 1, semester: 1, kind: 1, title: 1 }, { unique: true });
module.exports = mongoose.model('SubjectTopic', schema);

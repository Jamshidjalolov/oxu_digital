const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema({
  lesson: { type: ObjectId, ref: 'Lesson', required: true, unique: true },
  teacher: { type: ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['open', 'travelling', 'binary'], required: true },
  title: { type: String, required: true, trim: true, minlength: 8, maxlength: 200 },
  topic: { type: String, required: true, trim: true, maxlength: 300 },
  groups: [{ type: ObjectId, ref: 'Group' }],
  department: { type: String, trim: true },
  studentCount: { type: Number, min: 0, max: 10000 },
  onCampus: Boolean,
  location: { type: String, trim: true, maxlength: 250 },
  notes: { type: String, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewNote: { type: String, default: '', maxlength: 500 },
  protocol: {
    name: String,
    data: String,
    title: { type: String, trim: true, maxlength: 200 },
    faculty: { type: String, trim: true, maxlength: 160 },
    building: { type: String, trim: true, maxlength: 160 },
    videoUrl: { type: String, trim: true, maxlength: 1000 },
    participantCount: { type: Number, min: 0 },
    submittedAt: Date,
  },
  protocolStatus: { type: String, enum: ['not_due', 'pending', 'draft', 'uploaded', 'approved', 'rejected'], default: 'not_due' },
  protocolReviewNote: { type: String, trim: true, maxlength: 500 },
  protocolReviewedAt: Date,
  protocolReviewedBy: { type: ObjectId, ref: 'User' },
  protocolExpiredAt: Date,
  reviewedBy: { type: ObjectId, ref: 'User' },
  reviewedAt: Date,
  protocolDueAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('OpenLesson', schema);

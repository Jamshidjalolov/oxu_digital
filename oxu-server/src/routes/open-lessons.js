const express = require('express');
const mongoose = require('mongoose');
const OpenLesson = require('../models/OpenLesson');
const Lesson = require('../models/Lesson');
const Attendance = require('../models/Attendance');
const { auth, requireRole } = require('../middleware/auth');
const { notifyAdmins, notifyUsers } = require('../notifications');
const attendanceRoster = require('../utils/attendance-roster');

const router = express.Router();
router.use(auth);
const teacherOnly = requireRole('teacher', 'department_head');
router.put('/:id/protocol', teacherOnly, express.json({ limit: '7mb' }));
router.use(express.json({ limit: '512kb' }));
const dayMs = 24 * 60 * 60 * 1000;
const scheduleTime = (lesson, field) => Date.parse(`${lesson.date}T${lesson[field]}:00+05:00`);
const deadlineFor = (lesson) => scheduleTime(lesson, 'startTime') - dayMs;
const deadlineMessage = 'E’lon dars boshlanishidan kamida 24 soat oldin yuboriladi.';
const teacherUrls = { teacher: '/teacher/open-lessons', department_head: '/department-head/open-lessons' };
const protocolUrls = { teacher: '/teacher/open-lessons/protocols', department_head: '/department-head/open-lessons/protocols' };
const editableProtocolStatuses = ['pending', 'draft'];
const pdfLimit = 5 * 1024 * 1024;
const pdfPrefix = 'data:application/pdf;base64,';
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const scheduleLocation = (lesson) => [lesson.room && `${lesson.room}-xona`, lesson.building].filter(Boolean).join(', ');
const ownLesson = (lessonId, teacher) => Lesson.findOne({ _id: lessonId, teacher })
  .populate('subject', 'name department')
  .populate('groups', 'name');

function expireProtocols(filter) {
  const now = new Date();
  return OpenLesson.updateMany(
    { ...filter, status: 'approved', protocolStatus: { $in: editableProtocolStatuses }, protocolDueAt: { $lt: now } },
    { $set: { protocolStatus: 'rejected', protocolExpiredAt: now, protocolReviewNote: 'Bayonnoma darsdan keyin 5 kun ichida tekshiruvga yuborilmadi.' } },
  );
}

function protocolIsShared(row) {
  return ['uploaded', 'approved'].includes(row.protocolStatus) ||
    (row.protocolStatus === 'rejected' && !row.protocolExpiredAt);
}

router.get('/', async (req, res) => {
  const isAdmin = ['admin', 'scientific'].includes(req.user.role);
  const filter = isAdmin ? {} : { teacher: req.user._id };
  await expireProtocols(filter);
  const rows = await OpenLesson.find(filter)
    .select('-protocol.data')
    .populate({
      path: 'lesson',
      select: 'date startTime endTime pairNumber room building type subject groups',
      populate: [{ path: 'subject', select: 'name department' }, { path: 'groups', select: 'name' }],
    })
    .populate('groups', 'name')
    .populate('teacher', 'fullName')
    .sort({ createdAt: -1 })
    .lean();
  const attendance = await Attendance.aggregate([
    { $match: { lesson: { $in: rows.flatMap((row) => row.lesson ? [row.lesson._id] : []) } } },
    { $group: {
      _id: '$lesson',
      total: { $sum: 1 },
      present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
    } },
  ]);
  const byLesson = new Map(attendance.map(({ _id, total, present }) => [String(_id), { total, present }]));
  res.json(rows.map((row) => ({
    ...row,
    protocol: isAdmin && !protocolIsShared(row) ? undefined : row.protocol,
    attendanceSummary: byLesson.get(String(row.lesson?._id)) ?? null,
  })));
});

router.get('/lesson/:id', teacherOnly, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ message: 'Dars topilmadi' });
  }
  const lesson = await ownLesson(req.params.id, req.user._id);
  if (!lesson) return res.status(404).json({ message: 'Dars topilmadi' });
  const [announcement, roster] = await Promise.all([
    OpenLesson.exists({ lesson: lesson._id }),
    attendanceRoster(lesson.groups.map((group) => group._id)),
  ]);
  const counts = new Map();
  for (const student of roster) {
    const groupId = String(student.group);
    counts.set(groupId, (counts.get(groupId) || 0) + 1);
  }
  const deadline = deadlineFor(lesson);
  res.json({
    lesson,
    department: lesson.subject?.department || req.user.department?.name || '',
    location: scheduleLocation(lesson),
    groups: lesson.groups.map((group) => ({ id: group._id, name: group.name, studentCount: counts.get(String(group._id)) || 0 })),
    deadline,
    canSubmit: Date.now() <= deadline && !announcement,
    blockedReason: announcement ? 'Bu dars uchun e’lon yuborilgan.' : deadlineMessage,
  });
});

router.post('/', teacherOnly, async (req, res) => {
  const { lessonId, kind, groupIds, onCampus } = req.body;
  const title = clean(req.body.title);
  const topic = clean(req.body.topic);
  const notes = clean(req.body.notes);
  if (!mongoose.isObjectIdOrHexString(lessonId) || !['open', 'travelling', 'binary'].includes(kind) ||
      title.length < 8 || title.length > 200 || topic.length < 8 || topic.length > 300 ||
      notes.length > 1000 || (onCampus != null && typeof onCampus !== 'boolean')) {
    return res.status(400).json({ message: 'Dars turi, hujjat nomi va mavzusini to‘g‘ri kiriting.' });
  }
  const lesson = await ownLesson(lessonId, req.user._id);
  if (!lesson) return res.status(404).json({ message: 'Dars topilmadi' });
  const scheduledGroups = lesson.groups.map((group) => String(group._id));
  const groups = groupIds ?? scheduledGroups;
  if (!Array.isArray(groups) || !groups.length || new Set(groups).size !== groups.length ||
      groups.some((id) => !scheduledGroups.includes(id))) {
    return res.status(400).json({ message: 'Dars jadvalidagi guruhni tanlang.' });
  }
  const scheduledLocation = scheduleLocation(lesson);
  const location = (kind === 'travelling' || !scheduledLocation ? clean(req.body.location) : '') || scheduledLocation;
  if (location.length > 250 || (req.body.location != null && !location)) {
    return res.status(400).json({ message: 'Dars manzilini to‘g‘ri kiriting.' });
  }
  const roster = await attendanceRoster(groups);
  if (!(Date.now() <= deadlineFor(lesson))) return res.status(400).json({ message: deadlineMessage });
  const row = await OpenLesson.create({
    lesson: lesson._id, teacher: req.user._id, kind, title, topic, notes, location, groups,
    department: lesson.subject?.department || req.user.department?.name || '',
    studentCount: roster.length, onCampus: onCampus ?? kind !== 'travelling',
  });
  await notifyAdmins({
    actor: req.user._id, kind: 'open.lesson.submitted', title: 'Ochiq dars so‘rovi',
    body: `${title} tasdiqlashga yuborildi.`, urls: { admin: '/admin/open-lessons' },
  });
  res.status(201).json(row);
});
router.put('/:id/review', requireRole('admin', 'scientific'), async (req, res) => {
  const { status } = req.body;
  const reviewNote = clean(req.body.reviewNote).slice(0, 500);
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Holat noto‘g‘ri.' });
  const request = await OpenLesson.findById(req.params.id).select('lesson');
  if (!request) return res.status(404).json({ message: 'So‘rov topilmadi.' });
  const changes = { status, reviewNote, reviewedBy: req.user._id, reviewedAt: new Date() };
  if (status === 'approved') {
    const lesson = await Lesson.findById(request.lesson);
    if (!lesson) return res.status(409).json({ message: 'Dars jadvaldan olib tashlangan.' });
    changes.protocolDueAt = new Date(scheduleTime(lesson, 'endTime') + 5 * dayMs);
    changes.protocolStatus = 'pending';
  }
  const row = await OpenLesson.findOneAndUpdate(
    { _id: request._id, status: 'pending' }, { $set: changes }, { new: true },
  );
  if (!row) return res.status(409).json({ message: 'Bu e’lon bo‘yicha qaror qabul qilingan.' });
  await notifyUsers([row.teacher], {
    actor: req.user._id, kind: `open.lesson.${status}`,
    title: status === 'approved' ? 'Ochiq dars tasdiqlandi' : 'Ochiq dars rad etildi',
    body: reviewNote || row.title, urls: teacherUrls,
  });
  res.json(row);
});

function protocolRecord(filter) {
  return OpenLesson.findOne(filter).select('-protocol.data')
    .populate({
      path: 'lesson', select: 'date startTime endTime pairNumber room building type subject groups',
      populate: [{ path: 'subject', select: 'name department' }, { path: 'groups', select: 'name faculty' }],
    })
    .populate('groups', 'name faculty')
    .lean();
}

function protocolBlocked(row, now = Date.now()) {
  if (!editableProtocolStatuses.includes(row.protocolStatus)) return row.protocolReviewNote || 'Bayonnoma holati yakunlangan yoki tekshiruvda.';
  if (!row.lesson) return 'Dars jadvaldan olib tashlangan.';
  if (!(now >= scheduleTime(row.lesson, 'endTime'))) return 'Bayonnoma dars tugaganidan keyin ochiladi.';
  if (!(now <= new Date(row.protocolDueAt).getTime())) return 'Bayonnoma uchun 5 kunlik muddat tugagan.';
  return '';
}

async function protocolAttendance(lesson) {
  const records = await Attendance.find({ lesson: lesson._id }).select('status -_id').lean();
  if (records.length) return records.filter((record) => record.status === 'present').length;
  const roster = await attendanceRoster(lesson.groups.map((group) => group._id));
  return roster.length ? null : 0;
}

const protocolFaculty = (row) => {
  const groups = row.groups?.length ? row.groups : row.lesson?.groups ?? [];
  return [...new Set(groups.map((group) => group.faculty).filter(Boolean))].join(', ');
};

router.get('/:id/protocol-details', teacherOnly, async (req, res) => {
  const filter = { _id: req.params.id, teacher: req.user._id, status: 'approved' };
  await expireProtocols(filter);
  const row = await protocolRecord(filter);
  if (!row) return res.status(404).json({ message: 'Tasdiqlangan e’lon topilmadi.' });
  const blockedReason = protocolBlocked(row);
  const participantCount = row.protocol?.participantCount ?? (row.lesson ? await protocolAttendance(row.lesson) : null);
  res.json({
    ...row,
    creatorCode: String(req.user._id).slice(-8).toUpperCase(),
    faculty: protocolFaculty(row),
    department: row.department || row.lesson?.subject?.department || req.user.department?.name || '',
    participantCount, canEdit: !blockedReason, blockedReason,
  });
});

function validVideoUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validPdf(file) {
  const data = file?.data;
  if (typeof data !== 'string' || !data.startsWith(pdfPrefix) ||
      data.length > pdfPrefix.length + Math.ceil(pdfLimit / 3) * 4) return false;
  const encoded = data.slice(pdfPrefix.length);
  const pdf = Buffer.from(encoded, 'base64');
  return pdf.length <= pdfLimit && pdf.subarray(0, 5).toString('ascii') === '%PDF-' && pdf.toString('base64') === encoded;
}

router.put('/:id/protocol', async (req, res) => {
  const filter = { _id: req.params.id, teacher: req.user._id, status: 'approved' };
  await expireProtocols(filter);
  const row = await protocolRecord(filter);
  if (!row) return res.status(404).json({ message: 'Tasdiqlangan e’lon topilmadi.' });
  const blockedReason = protocolBlocked(row);
  if (blockedReason) return res.status(400).json({ message: blockedReason });
  const { intent = 'submit', file } = req.body;
  if (!['draft', 'submit'].includes(intent)) return res.status(400).json({ message: 'Bayonnoma amali noto‘g‘ri.' });
  const submitting = intent === 'submit';
  const title = clean(req.body.title);
  const videoUrl = clean(req.body.videoUrl);
  const faculty = protocolFaculty(row) || clean(req.body.faculty);
  const building = row.lesson.building || clean(req.body.building);
  if (title.length > 200 || videoUrl.length > 1000 || clean(req.body.faculty).length > 160 || building.length > 160 ||
      (videoUrl && !validVideoUrl(videoUrl))) {
    return res.status(400).json({ message: 'Bayonnoma ma’lumotlarini va video havolasini tekshiring.' });
  }
  if (file != null && !validPdf(file)) {
    return res.status(400).json({ message: 'Haqiqiy PDF fayl tanlang. Eng katta hajm 5 MB.' });
  }
  if (submitting && (title.length < 5 || !videoUrl || !building || (!file && !row.protocol?.name))) {
    return res.status(400).json({ message: 'Hujjat nomi, bino, video havolasi va PDF fayl majburiy.' });
  }
  const participantCount = submitting ? await protocolAttendance(row.lesson) : null;
  if (submitting && participantCount === null) return res.status(400).json({ message: 'Avval shu darsning davomatini saqlang.' });

  const changes = {
    protocolStatus: submitting ? 'uploaded' : 'draft',
    'protocol.title': title, 'protocol.videoUrl': videoUrl, 'protocol.faculty': faculty, 'protocol.building': building,
  };
  if (file) {
    changes['protocol.name'] = clean(file.name).slice(0, 150) || 'bayonnoma.pdf';
    changes['protocol.data'] = file.data;
  }
  if (submitting) {
    changes['protocol.participantCount'] = participantCount;
    changes['protocol.submittedAt'] = new Date();
  }
  const result = await OpenLesson.findOneAndUpdate(
    { ...filter, protocolStatus: row.protocolStatus, protocolDueAt: { $gte: new Date() } },
    { $set: changes }, { new: true, projection: { 'protocol.data': 0 }, runValidators: true },
  );
  if (!result) return res.status(409).json({ message: 'Bayonnoma holati o‘zgardi. Sahifani yangilang.' });
  if (submitting) {
    await notifyAdmins({
      actor: req.user._id, kind: 'open.lesson.protocol.submitted', title: 'Bayonnoma tekshiruvga yuborildi',
      body: title, urls: { admin: '/admin/open-lessons' },
    });
  }
  res.json(result);
});

router.get('/:id/protocol', async (req, res) => {
  const filter = { _id: req.params.id };
  if (!['admin', 'scientific'].includes(req.user.role)) filter.teacher = req.user._id;
  const row = await OpenLesson.findOne(filter).select('protocolStatus protocolExpiredAt protocol.data');
  if (!row?.protocol?.data || (['admin', 'scientific'].includes(req.user.role) && !protocolIsShared(row))) {
    return res.status(404).json({ message: 'PDF topilmadi.' });
  }
  res.set('Cache-Control', 'private, no-store');
  res.attachment('bayonnoma.pdf').send(Buffer.from(row.protocol.data.slice(pdfPrefix.length), 'base64'));
});

router.put('/:id/protocol-review', requireRole('admin', 'scientific'), async (req, res) => {
  const { status } = req.body;
  const note = clean(req.body.reviewNote).slice(0, 500);
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Holat noto‘g‘ri.' });
  if (status === 'rejected' && !note) return res.status(400).json({ message: 'Rad etish sababini yozing.' });
  const row = await OpenLesson.findOneAndUpdate(
    { _id: req.params.id, protocolStatus: 'uploaded' },
    { $set: { protocolStatus: status, protocolReviewNote: note, protocolReviewedAt: new Date(), protocolReviewedBy: req.user._id } },
    { new: true, projection: { 'protocol.data': 0 } },
  );
  if (!row) return res.status(409).json({ message: 'Tekshiriladigan bayonnoma topilmadi.' });
  await notifyUsers([row.teacher], {
    actor: req.user._id, kind: `open.lesson.protocol.${status}`,
    title: status === 'approved' ? 'Bayonnoma tasdiqlandi' : 'Bayonnoma rad etildi',
    body: note || row.protocol?.title || row.title, urls: protocolUrls,
  });
  res.json(row);
});

module.exports = router;

const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Work = require('../models/MonthlyWork');
const Salary = require('../models/MonthlySalary');
const KpiPenalty = require('../models/KpiPenalty');
const { auth, requireRole } = require('../middleware/auth');
const { positions, categories } = require('../scientific-policy');
const { report, monthValid } = require('../scientific-report');
const router = express.Router();
const isReviewer = user => ['admin', 'scientific'].includes(user.role);
const clean = v => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
router.use(auth, requireRole('admin', 'scientific', 'teacher', 'department_head'));
async function refresh(teacher) {
  const reviewers = await User.find({ role: { $in: ['admin', 'scientific'] }, approved: true }).select('_id');
  require('../realtime').publish([teacher, ...reviewers.map(u => u._id)]);
}
router.get('/policy', (req, res) => res.json({ positions, categories }));
router.get('/report', async (req, res) => {
  if (!monthValid(req.query.month)) return res.status(400).json({ message: 'Oy formati YYYY-MM bo‘lishi kerak' });
  const rows = await report(req.query.month, isReviewer(req.user) ? null : req.user._id);
  res.json({ rows, positions, categories });
});
router.post('/works', requireRole('teacher', 'department_head'), async (req, res) => {
  const { category, date } = req.body;
  const title = clean(req.body.title), description = clean(req.body.description), url = clean(req.body.url);
  if (!Object.hasOwn(categories, category) || title.length < 8 || title.length > 200 || description.length < 20 || description.length > 2000)
    return res.status(400).json({ message: 'Yo‘nalish, nom (8–200 belgi) va bajarilgan ish izohini (20–2000 belgi) to‘liq kiriting' });
  if (typeof date !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date > new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())) return res.status(400).json({ message: 'Ish bajarilgan sanani to‘g‘ri kiriting; kelajakdagi ish qabul qilinmaydi' });
  try { if (url.length > 1000 || new URL(url).protocol !== 'https:') throw Error(); } catch { return res.status(400).json({ message: 'Dalil uchun to‘liq https:// havola kiriting' }); }
  if (await Salary.exists({ teacher: req.user._id, month: date.slice(0, 7) })) return res.status(409).json({ message: 'Bu oy hisoboti yakunlangan' });
  const work = await Work.create({ teacher: req.user._id, category, date, title, description, url });
  await refresh(req.user._id);
  res.status(201).json(work);
});
router.put('/works/:id/review', requireRole('admin', 'scientific'), async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Ish kodi noto‘g‘ri' });
  const status = req.body.status, reviewNote = clean(req.body.reviewNote);
  if (!['approved', 'rejected'].includes(status) || reviewNote.length > 1000 || (status === 'rejected' && reviewNote.length < 5)) return res.status(400).json({ message: 'Tasdiq holatini yoki rad etish sababini to‘ldiring' });
  const work = await Work.findById(req.params.id);
  if (!work) return res.status(404).json({ message: 'Ish topilmadi' });
  if (await Salary.exists({ teacher: work.teacher, month: work.date.slice(0, 7) })) return res.status(409).json({ message: 'Bu oy hisoboti yakunlangan' });
  Object.assign(work, { status, reviewNote, reviewedBy: req.user._id, reviewedAt: new Date() });
  await work.save(); await refresh(work.teacher);
  res.json(work);
});
router.post('/works/:id/grant', requireRole('admin', 'scientific'), async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Xodim kodi noto‘g‘ri' });
  const { category, date, title, description, url, month } = req.body;
  const teacher = await User.findOne({ _id: req.params.id, role: { $in: ['teacher', 'department_head'] }, approved: true }).select('_id fullName department');
  if (!teacher) return res.status(404).json({ message: 'O‘qituvchi topilmadi' });
  if (!Object.hasOwn(categories, category) || typeof title !== 'string' || title.trim().length < 8 || title.trim().length > 200 || typeof description !== 'string' || description.trim().length < 20 || description.trim().length > 2000)
    return res.status(400).json({ message: 'Yo‘nalish, nom (8–200 belgi) va izoh (20–2000 belgi)ni to‘liq kiriting' });
  if (typeof date !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
    return res.status(400).json({ message: 'Ish bajarilgan sanani to‘g‘ri kiriting' });
  if (!monthValid(month) || date.slice(0, 7) !== month) return res.status(400).json({ message: 'Ustama sanasi tanlangan oyga mos bo‘lishi kerak' });
  try { if (typeof url !== 'string' || url.length > 1000 || new URL(url).protocol !== 'https:') throw Error(); } catch { return res.status(400).json({ message: 'Dalil uchun to‘liq https:// havola kiriting' }); }
  if (await Salary.exists({ teacher: teacher._id, month: date.slice(0, 7) })) return res.status(409).json({ message: 'Bu oy hisoboti yakunlangan' });
  const work = await Work.create({
    teacher: teacher._id,
    category,
    date,
    title: title.trim(),
    description: description.trim(),
    url,
    status: 'approved',
    reviewNote: 'Ilmiy bo‘lim tomonidan to‘g‘ridan-to‘g‘ri tasdiqlandi',
    reviewedBy: req.user._id,
    reviewedAt: new Date(),
  });
  await refresh(teacher._id);
  res.status(201).json(work);
});
router.post('/penalties', requireRole('admin', 'scientific'), async (req, res) => {
  const teacherId = req.body.teacherId;
  const category = typeof req.body.category === 'string' ? req.body.category : '';
  const percent = Number(req.body.percent);
  const points = Number(req.body.points);
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  const month = typeof req.body.month === 'string' ? req.body.month : '';
  const categories = ['', 'pedagogical', 'e_otm', 'professor', 'lessons', 'nb_platform', 'mentoring', 'open_lesson'];
  if (!mongoose.isObjectIdOrHexString(teacherId) || !categories.includes(category) || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || reason.length < 10 || reason.length > 1000)
    return res.status(400).json({ message: 'Minus yo‘nalishi, oy va kamida 10 belgilik sababni kiriting' });
  const isPercentPenalty = Boolean(category) && percent === 5;
  if (!isPercentPenalty && (!Number.isFinite(points) || points <= 0 || points > 10))
    return res.status(400).json({ message: 'Minus foizini yoki ballini to‘g‘ri kiriting' });
  const teacher = await User.findOne({ _id: teacherId, role: { $in: ['teacher', 'department_head'] }, approved: true }).select('department fullName');
  if (!teacher || !teacher.department) return res.status(404).json({ message: 'O‘qituvchining kafedrasi topilmadi' });
  const penalty = await KpiPenalty.create({ teacher: teacher._id, department: teacher.department, points: isPercentPenalty ? 0 : points, category: isPercentPenalty ? category : '', percent: isPercentPenalty ? percent : 0, reason, month, createdBy: req.user._id });
  await refresh(teacher._id);
  res.status(201).json(await penalty.populate('createdBy', 'fullName'));
});
router.post('/salary/:id/finalize', requireRole('admin', 'scientific'), async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id) || !monthValid(req.body.month)) return res.status(400).json({ message: 'Xodim yoki oy noto‘g‘ri' });
  const [row] = await report(req.body.month, req.params.id);
  if (!row || !row.configured || !row.active) return res.status(400).json({ message: 'Faol xodimning lavozimi belgilangan bo‘lishi kerak' });
  if (row.works.some(w => w.status === 'pending')) return res.status(409).json({ message: 'Avval kutilayotgan ishlarni ko‘rib chiqing' });
  if (row.finalized) return res.status(409).json({ message: 'Bu oy hisoboti allaqachon yakunlangan' });
  const { finalized, ...snapshot } = row;
  const result = await Salary.create({ teacher: row.id, month: req.body.month, snapshot, approvedBy: req.user._id });
  await refresh(row.id); res.status(201).json({ id: result._id });
});
router.get('/evidence/:source/:id', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Kod noto‘g‘ri' });
  const source = req.params.source;
  if (source === 'document') {
    const doc = await require('../models/AcademicDocument').findById(req.params.id).select('authors file');
    if (!doc || (!isReviewer(req.user) && !doc.authors.some(a => String(a) === String(req.user._id)))) return res.sendStatus(403);
    if (!doc.file?.data) return res.status(404).json({ message: 'PDF yuklanmagan' });
    return res.json(doc.file);
  }
  if (source === 'lms') {
    const doc = await require('../models/SubjectTopic').findById(req.params.id).select('+resource.data');
    if (!doc || (!isReviewer(req.user) && String(doc.resource?.uploadedBy || doc.createdBy) !== String(req.user._id))) return res.sendStatus(403);
    if (!doc.resource?.data) return res.status(404).json({ message: 'PDF yuklanmagan' });
    return res.json({ name: doc.resource.name, data: 'data:application/pdf;base64,' + doc.resource.data });
  }
  if (source === 'open_lesson') {
    const doc = await require('../models/OpenLesson').findById(req.params.id).select('teacher protocol protocolStatus protocolExpiredAt');
    if (!doc || (!isReviewer(req.user) && String(doc.teacher) !== String(req.user._id))) return res.sendStatus(403);
    const shared = ['uploaded', 'approved'].includes(doc.protocolStatus) || (doc.protocolStatus === 'rejected' && !doc.protocolExpiredAt);
    if (isReviewer(req.user) && !shared) return res.status(403).json({ message: 'Qoralama bayonnoma hali tekshiruvga yuborilmagan' });
    if (!doc.protocol?.data) return res.status(404).json({ message: 'Bayonnoma yuklanmagan' });
    return res.json({ name: doc.protocol.name, data: doc.protocol.data });
  }
  res.status(400).json({ message: 'Dalil turi topilmadi' });
});
module.exports = router;

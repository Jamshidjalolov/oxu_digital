const express = require('express');
const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Topic = require('../models/SubjectTopic');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();
router.use(auth, requireRole('teacher', 'department_head', 'admin'));
router.use(express.json({ limit: '8mb' }));
const termValid = term => /^(20\d{2})-(fall|spring)$/.test(String(term || ''));
const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
const publish = req => require('../realtime').publish([req.user._id]);
const meta = topic => ({ id: topic._id, title: topic.title, kind: topic.kind, createdAt: topic.createdAt,
  resource: topic.resource?.name ? { name: topic.resource.name, title: topic.resource.title, uploadedAt: topic.resource.uploadedAt } : null });

router.get('/', async (req, res) => {
  const semester = req.query.semester;
  if (!termValid(semester)) return res.status(400).json({ message: 'Semestr noto‘g‘ri' });
  const subjects = await Subject.find({ responsibleTeacher: req.user._id }).select('name nameRu nameEn code department semester syllabus.name').lean();
  const rows = subjects.filter(s => Number(s.semester || 1) % 2 === (semester.endsWith('fall') ? 1 : 0));
  const topics = await Topic.find({ subject: { $in: rows.map(s => s._id) }, semester }).select('subject resource.name').lean();
  res.json(rows.map(s => ({ id: s._id, name: s.name, nameRu: s.nameRu, nameEn: s.nameEn, code: s.code, department: s.department,
    syllabusCount: s.syllabus?.name ? 1 : 0, topicCount: topics.filter(t => String(t.subject) === String(s._id)).length,
    resourceCount: topics.filter(t => String(t.subject) === String(s._id) && t.resource?.name).length })));
});
router.use('/:id', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Fan kodi noto‘g‘ri' });
  const subject = await Subject.findOne({ _id: req.params.id, responsibleTeacher: req.user._id }).select('-syllabus.data');
  if (!subject) return res.status(403).json({ message: 'Siz bu fan uchun mas’ul etib biriktirilmagansiz' });
  req.subject = subject;
  next();
});
router.get('/:id', async (req, res) => {
  if (!termValid(req.query.semester)) return res.status(400).json({ message: 'Semestr noto‘g‘ri' });
  const topics = await Topic.find({ subject: req.subject._id, semester: req.query.semester }).sort({ createdAt: 1 }).lean();
  res.json({ subject: req.subject, topics: topics.map(meta) });
});
router.get('/:id/syllabus', async (req, res) => {
  const subject = await Subject.findById(req.subject._id).select('syllabus');
  if (!subject.syllabus?.data) return res.status(404).json({ message: 'Sillabus yuklanmagan' });
  res.json(subject.syllabus);
});
router.post('/:id/topics', async (req, res) => {
  const title = clean(req.body.title);
  if (!termValid(req.body.semester) || title.length < 5 || title.length > 300 || !['lecture', 'practice', 'lab', 'seminar'].includes(req.body.kind))
    return res.status(400).json({ message: 'Semestr, mashg‘ulot turi va mavzuni (5–300 belgi) to‘liq kiriting' });
  const topic = await Topic.create({ subject: req.subject._id, semester: req.body.semester, title, kind: req.body.kind, createdBy: req.user._id });
  publish(req);
  res.status(201).json(meta(topic));
});
router.use('/:id/topics/:topicId', async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.topicId)) return res.status(400).json({ message: 'Mavzu kodi noto‘g‘ri' });
  req.topic = await Topic.findOne({ _id: req.params.topicId, subject: req.subject._id });
  if (!req.topic) return res.status(404).json({ message: 'Mavzu topilmadi' });
  next();
});
router.get('/:id/topics/:topicId/resource', async (req, res) => {
  const topic = await Topic.findById(req.topic._id).select('+resource.data');
  if (!topic.resource?.data) return res.status(404).json({ message: 'Resurs yuklanmagan' });
  const buffer = Buffer.from(topic.resource.data, 'base64');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': "attachment; filename=topic.pdf; filename*=UTF-8''" + encodeURIComponent(topic.resource.name), 'Cache-Control': 'private, no-store' });
  res.send(buffer);
});
router.put('/:id/topics/:topicId/resource', async (req, res) => {
  const title = clean(req.body.title), name = clean(req.body.name), data = req.body.data;
  if (title.length < 3 || title.length > 200 || !name.toLowerCase().endsWith('.pdf') || name.length > 180 || typeof data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data))
    return res.status(400).json({ message: 'Hujjat nomi va PDF faylni to‘g‘ri kiriting' });
  const buffer = Buffer.from(data, 'base64');
  if (buffer.length > 5 * 1024 * 1024 || buffer.length < 16 || buffer.subarray(0, 5).toString() !== '%PDF-' || !buffer.subarray(-1024).includes(Buffer.from('%%EOF')))
    return res.status(400).json({ message: 'Haqiqiy PDF fayl yuklang (maksimal 5 MB)' });
  req.topic.resource = { title, name, data, uploadedAt: new Date(), uploadedBy: req.user._id };
  await req.topic.save(); publish(req);
  res.json(meta(req.topic));
});
router.delete('/:id/topics/:topicId/resource', async (req, res) => {
  req.topic.resource = undefined;
  await req.topic.save(); publish(req);
  res.json({ ok: true });
});
module.exports = router;

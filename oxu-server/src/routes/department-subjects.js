const express = require('express');
const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Department = require('../models/Department');
const User = require('../models/User');
const Lesson = require('../models/Lesson');
const OpenLesson = require('../models/OpenLesson');
const { auth, requireRole } = require('../middleware/auth');
const { notifyUsers } = require('../notifications');

const router = express.Router();
router.use(auth, requireRole('department_head', 'admin'));

const clean = value => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const semesterValid = value => /^(20\d{2})-(fall|spring)$/.test(String(value || ''));
const termNumber = semester => semester.endsWith('fall') ? 1 : 0;
const semesterRange = semester => {
  const year = Number(semester.slice(0, 4));
  return semester.endsWith('fall')
    ? { $gte: `${year}-09-01`, $lte: `${year + 1}-01-31` }
    : { $gte: `${year}-02-01`, $lte: `${year}-08-31` };
};

router.get('/', async (req, res) => {
  const semester = String(req.query.semester || '');
  if (!semesterValid(semester)) return res.status(400).json({ message: 'Semestr formati noto‘g‘ri' });
  if (req.query.departmentId && !mongoose.isObjectIdOrHexString(req.query.departmentId))
    return res.status(400).json({ message: 'Kafedra noto‘g‘ri tanlangan' });
  const departments = await Department.find({ active: true }).select('name code').sort({ name: 1 }).lean();
  const selectedDepartment = req.query.departmentId
    ? departments.find(item => String(item._id) === req.query.departmentId)
    : null;
  if (req.query.departmentId && !selectedDepartment) return res.status(404).json({ message: 'Kafedra topilmadi' });

  const allSubjects = await Subject.find().select('name nameRu nameEn code department direction semester course credits groups syllabus.name responsibleTeacher').populate('responsibleTeacher', 'fullName role department approved').sort({ name: 1 }).lean();
  const subjects = allSubjects.filter(subject =>
    Number(subject.semester || 1) % 2 === termNumber(semester) &&
    (!selectedDepartment || clean(subject.department) === clean(selectedDepartment.name)));
  const ids = subjects.map(subject => subject._id);
  const lessons = await Lesson.find({ subject: { $in: ids }, date: semesterRange(semester) }).select('_id subject').lean();
  const lessonCount = new Map(ids.map(id => [String(id), 0]));
  for (const lesson of lessons) lessonCount.set(String(lesson.subject), (lessonCount.get(String(lesson.subject)) || 0) + 1);
  const topics = await OpenLesson.find({ lesson: { $in: lessons.map(lesson => lesson._id) } }).select('lesson topic status protocol.name protocolStatus').lean();
  const lessonSubject = new Map(lessons.map(lesson => [String(lesson._id), String(lesson.subject)]));
  const topicSets = new Map(ids.map(id => [String(id), new Set()]));
  const protocolCount = new Map(ids.map(id => [String(id), 0]));
  for (const item of topics) {
    if (item.status !== 'approved') continue;
    const id = lessonSubject.get(String(item.lesson));
    if (!id) continue;
    if (item.topic) topicSets.get(id)?.add(clean(item.topic));
    if (item.protocol?.name && item.protocolStatus === 'approved') protocolCount.set(id, (protocolCount.get(id) || 0) + 1);
  }
  const teachers = await User.find({ role: { $in: ['teacher', 'department_head'] }, approved: true }).select('fullName department').populate('department', 'name').sort({ fullName: 1 }).lean();
  res.json({
    semester, departments,
    teachers: teachers.map(teacher => ({ id: teacher._id, fullName: teacher.fullName, departmentId: teacher.department?._id || null, departmentName: teacher.department?.name || '' })),
    rows: subjects.map(subject => ({
      departmentId: departments.find(item => clean(item.name) === clean(subject.department))?._id || null,
      id: subject._id, name: subject.name, nameRu: subject.nameRu || '', nameEn: subject.nameEn || '', code: subject.code || '',
      department: subject.department || '', direction: subject.direction || '', semester: subject.semester, course: subject.course, credits: subject.credits,
      groupCount: subject.groups?.length || 0,
      lessonCount: lessonCount.get(String(subject._id)) || 0,
      syllabusCount: subject.syllabus?.name ? 1 : 0,
      topicCount: topicSets.get(String(subject._id))?.size || 0,
      topicResourceCount: protocolCount.get(String(subject._id)) || 0,
      responsible: subject.responsibleTeacher?.approved && ['teacher', 'department_head'].includes(subject.responsibleTeacher.role)
        ? { id: subject.responsibleTeacher._id, fullName: subject.responsibleTeacher.fullName } : null,
      canEdit: Boolean(departments.find(item => clean(item.name) === clean(subject.department))) &&
        (req.user.role === 'admin' || Boolean(req.user.department && clean(subject.department) === clean(req.user.department.name))),
    })),
  });
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Fan noto‘g‘ri tanlangan' });
  const semester = String(req.query.semester || '');
  if (!semesterValid(semester)) return res.status(400).json({ message: 'Semestr formati noto‘g‘ri' });
  const subject = await Subject.findById(req.params.id)
    .select('name nameRu nameEn code department direction semester course credits hours groups syllabus responsibleTeacher')
    .populate('groups', 'name course')
    .populate('responsibleTeacher', 'fullName')
    .lean();
  if (!subject) return res.status(404).json({ message: 'Fan topilmadi' });
  const lessons = await Lesson.find({ subject: subject._id, date: semesterRange(semester) }).select('_id date pairNumber').sort({ date: 1 }).lean();
  const announced = await OpenLesson.find({ lesson: { $in: lessons.map(lesson => lesson._id) }, status: 'approved' })
    .select('topic kind lesson protocol.name protocolStatus').lean();
  const lessonById = new Map(lessons.map(lesson => [String(lesson._id), lesson]));
  res.json({
    id: subject._id, name: subject.name, nameRu: subject.nameRu || '', nameEn: subject.nameEn || '',
    code: subject.code || '', department: subject.department || '', direction: subject.direction || '',
    semester: subject.semester, course: subject.course, credits: subject.credits,
    hours: subject.hours || {}, groups: (subject.groups || []).map(group => ({ id: group._id, name: group.name, course: group.course })),
    syllabus: subject.syllabus?.name && subject.syllabus?.data ? subject.syllabus : null,
    responsible: subject.responsibleTeacher ? { id: subject.responsibleTeacher._id, fullName: subject.responsibleTeacher.fullName } : null,
    lessonCount: lessons.length,
    topics: announced.map(item => ({ topic: item.topic, kind: item.kind, date: lessonById.get(String(item.lesson))?.date || '', protocolApproved: item.protocolStatus === 'approved' && Boolean(item.protocol?.name) })),
  });
});

router.put('/:id/responsible', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Fan noto‘g‘ri tanlangan' });
  const subject = await Subject.findById(req.params.id);
  if (!subject) return res.status(404).json({ message: 'Fan topilmadi' });
  const department = (await Department.find({ active: true })).find(item => clean(item.name) === clean(subject.department));
  if (!department) return res.status(400).json({ message: 'Fanga avval mavjud kafedrani biriktiring' });
  if (req.user.role !== 'admin' && String(req.user.department?._id) !== String(department._id))
    return res.status(403).json({ message: 'Faqat o‘z kafedrangiz fanini tahrirlashingiz mumkin' });
  const teacherId = req.body.teacherId;
  if (teacherId !== null && (typeof teacherId !== 'string' || !mongoose.isObjectIdOrHexString(teacherId)))
    return res.status(400).json({ message: 'O‘qituvchini to‘g‘ri tanlang' });
  let teacher = null;
  if (teacherId) {
    teacher = await User.findOne({ _id: teacherId, role: { $in: ['teacher', 'department_head'] }, department: department._id, approved: true }).select('fullName');
    if (!teacher) return res.status(400).json({ message: 'Shu kafedradagi faol o‘qituvchini tanlang' });
  }
  const previous = String(subject.responsibleTeacher || '');
  subject.responsibleTeacher = teacher?._id || null;
  await subject.save();
  if (previous !== String(subject.responsibleTeacher || '')) {
    require('../realtime').publish([previous, teacher?._id, req.user._id].filter(Boolean));
    if (teacher) await notifyUsers([teacher._id], {
      actor: req.user._id, kind: 'subject.responsible', title: 'Fan mas’uli etib belgilandingiz',
      body: `${subject.name} fani bo‘yicha mas’ul o‘qituvchi etib belgilandingiz.`,
      urls: { teacher: '/teacher/pedagog-subjects', department_head: '/department-head/pedagog-subjects' },
    });
  }
  res.json({ subjectId: subject._id, responsible: teacher ? { id: teacher._id, fullName: teacher.fullName } : null });
});

module.exports = router;

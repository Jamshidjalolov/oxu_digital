const User = require('./models/User');
const Document = require('./models/AcademicDocument');
const OpenLesson = require('./models/OpenLesson');
const Lesson = require('./models/Lesson');
const Topic = require('./models/SubjectTopic');
const Work = require('./models/MonthlyWork');
const Salary = require('./models/MonthlySalary');
const KpiPenalty = require('./models/KpiPenalty');
const { calculate } = require('./scientific-policy');
const monthValid = month => /^20\d{2}-(0[1-9]|1[0-2])$/.test(String(month || ''));
const monthOf = date => date ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit' }).format(new Date(date)) : '';
async function report(month, teacherId) {
  const staff = await User.find({ role: { $in: ['teacher', 'department_head'] }, ...(teacherId ? { _id: teacherId } : {}) }).select('fullName department position approved').populate('department', 'name').sort({ fullName: 1 }).lean();
  const ids = staff.map(s => s._id);
  const [documents, openLessons, topics, manual, salaries, lessons, penalties] = await Promise.all([
    Document.find({ authors: { $in: ids } }).select('authors title type status publishedAt createdAt reviewNote').lean(),
    OpenLesson.find({ teacher: { $in: ids } }).select('teacher title kind status protocolStatus protocolReviewedAt protocolReviewNote lesson').populate('lesson', 'date').lean(),
    Topic.find({ $or: [{ createdBy: { $in: ids } }, { 'resource.uploadedBy': { $in: ids } }], 'resource.name': { $exists: true } }).select('createdBy subject title resource.name resource.uploadedAt resource.uploadedBy').populate('subject', 'name').lean(),
    Work.find({ teacher: { $in: ids }, date: { $gte: `${month}-01`, $lte: `${month}-31` } }).lean(),
    Salary.find({ teacher: { $in: ids }, month }).populate('approvedBy', 'fullName').lean(),
    Lesson.find({ teacher: { $in: ids }, date: { $gte: `${month.slice(0, 4)}-01-01`, $lte: `${month.slice(0, 4)}-12-31` } }).select('teacher date attendanceTakenAt').lean(),
    KpiPenalty.find({ teacher: { $in: ids }, month, status: 'approved' }).populate('createdBy', 'fullName').lean(),
  ]);
  return staff.map(person => {
    const id = String(person._id), works = [];
    for (const d of documents) if (d.authors.some(a => String(a) === id) && monthOf(d.publishedAt || d.createdAt) === month) works.push({ id: String(d._id), source: 'document', category: d.type === 'article' ? 'article' : 'other', title: d.title, status: d.status, date: d.publishedAt || d.createdAt, note: d.reviewNote, type: d.type });
    for (const d of openLessons) if (String(d.teacher) === id && d.lesson?.date?.startsWith(month)) works.push({ id: String(d._id), source: 'open_lesson', category: ['open', 'travelling'].includes(d.kind) ? 'open_lesson' : 'other', title: d.title, date: d.lesson.date, status: d.status === 'rejected' || d.protocolStatus === 'rejected' ? 'rejected' : d.status === 'approved' && d.protocolStatus === 'approved' ? 'approved' : 'pending', note: d.protocolReviewNote });
    for (const d of topics) if (String(d.resource?.uploadedBy || d.createdBy) === id && d.resource?.name && monthOf(d.resource.uploadedAt) === month) works.push({ id: String(d._id), source: 'lms', subjectId: String(d.subject?._id || ''), category: 'lms', title: `${d.subject?.name || 'Fan'}: ${d.title}`, date: d.resource.uploadedAt, status: 'approved', fileName: d.resource.name });
    for (const d of manual) if (String(d.teacher) === id) works.push({ id: String(d._id), source: 'manual', category: d.category, title: d.title, description: d.description, url: d.url, date: d.date, status: d.status, note: d.reviewNote });
    works.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const ownLessons = lessons.filter(l => String(l.teacher) === id);
    const calculated = calculate(person.position, works);
    const personPenalties = penalties.filter(p => String(p.teacher) === id);
    const penaltyPercent = personPenalties.reduce((sum, p) => sum + Number(p.percent || 0), 0);
    const penaltyAmount = calculated.baseSalary * penaltyPercent / 100;
    const adjustedSalary = Math.max(0, calculated.totalSalary - penaltyAmount);
    const saved = salaries.find(s => String(s.teacher) === id);
    return { id, fullName: person.fullName, departmentId: person.department?._id, department: person.department?.name || 'Kafedra belgilanmagan', active: person.approved,
      month, ...calculated, penaltyPercent, penaltyAmount, totalSalary: adjustedSalary, works, monthlyHours: ownLessons.filter(l => l.date.startsWith(month) && l.attendanceTakenAt).length * 2,
      annualCompletedHours: ownLessons.filter(l => l.attendanceTakenAt).length * 2,
      plannedMonthlyHours: ownLessons.filter(l => l.date.startsWith(month)).length * 2,
      penalties: personPenalties.map(p => ({ id: String(p._id), points: p.points, category: p.category || '', percent: p.percent || 0, reason: p.reason, month: p.month, at: p.createdAt, by: p.createdBy?.fullName })),
      finalized: saved ? { id: saved._id, at: saved.createdAt, by: saved.approvedBy?.fullName, ...saved.snapshot } : null };
  });
}
module.exports = { report, monthOf, monthValid };

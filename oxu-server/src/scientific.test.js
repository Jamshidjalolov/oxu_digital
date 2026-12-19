const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
const app = require('./index');
const User = require('./models/User');
const Work = require('./models/MonthlyWork');
const Doc = require('./models/AcademicDocument');
const Subject = require('./models/Subject');
const Topic = require('./models/SubjectTopic');
const Lesson = require('./models/Lesson');
const OpenLesson = require('./models/OpenLesson');
const Department = require('./models/Department');
const { calculate, positions, categories } = require('./scientific-policy');
const { report, monthOf } = require('./scientific-report');
let mongo, server, base, teacher, other, reviewer, admin;
const token = u => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
const call = async (method, path, user, body) => {
  const response = await fetch(base + path, { method, headers: { Authorization: `Bearer ${token(user)}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
};
before(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  const department = await Department.create({ name: 'Science Department', code: 'SCI' });
  [teacher, other, reviewer, admin] = await User.create([
    { fullName: 'Science test teacher', phone: '908880001', role: 'teacher', position: 'trainee', department: department._id, password: 'unused' },
    { fullName: 'Science other teacher', phone: '908880002', role: 'teacher', position: 'professor', department: department._id, password: 'unused' },
    { fullName: 'Science reviewer', phone: '908880003', role: 'scientific', password: 'unused' },
    { fullName: 'Science admin', phone: '908880004', role: 'admin', password: 'unused' },
  ]);
  server = app.listen(0); await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { await new Promise(resolve => server.close(resolve)); await mongoose.disconnect(); await mongo.stop(); });
test('all six salaries: approved categories count once, pending/rejected do not count', () => {
  for (const [position, rate] of Object.entries(positions)) {
    const works = Object.keys(categories).flatMap(category => [{ category, status: 'approved' }, { category, status: 'approved' }]);
    const result = calculate(position, works);
    assert.equal(result.bonusPercent, 35); assert.equal(result.totalSalary, rate.salary * 135 / 100);
    assert.equal(result.annualHours, rate.annualHours);
    assert.equal(calculate(position, [{ category: 'article', status: 'pending' }, { category: 'responsibility', status: 'rejected' }]).totalSalary, rate.salary);
  }
  assert.equal(calculate('', []).configured, false);
  assert.equal(monthOf('2026-11-30T20:00:00Z'), '2026-12');
});
test('scientific role, monthly review, privacy, salary snapshot and duplicate protection', async () => {
  assert.equal((await call('GET', '/scientific/report?month=2026-13', reviewer)).status, 400);
  assert.equal((await call('GET', '/scientific/report?month=2026-11', teacher)).body.rows.length, 1);
  assert.equal((await call('GET', '/scientific/report?month=2026-11', reviewer)).body.rows.length, 2);
  assert.equal((await call('POST', '/admin/users', reviewer, { fullName: 'Forbidden', phone: '908880005', password: '123456', role: 'admin' })).status, 403);
  assert.equal((await call('PUT', '/auth/me', teacher, { position: 'professor' })).status, 400);
  assert.equal((await call('PUT', `/admin/users/${teacher.id}`, admin, { position: 'wrong' })).status, 400);
  const body = { category: 'social', title: 'Monthly outreach activity', description: 'Students attended the science outreach activity.', date: '2026-11-15', url: 'https://example.org/evidence' };
  assert.equal((await call('POST', '/scientific/works', teacher, { ...body, title: '  ' })).status, 400);
  assert.equal((await call('POST', '/scientific/works', teacher, { ...body, date: '2026-02-30' })).status, 400);
  assert.equal((await call('POST', '/scientific/works', teacher, { ...body, url: 'javascript:alert(1)' })).status, 400);
  const created = await call('POST', '/scientific/works', teacher, body); assert.equal(created.status, 201);
  assert.equal((await call('POST', '/scientific/works', teacher, body)).status, 409);
  const path = `/scientific/works/${created.body._id}/review`;
  assert.equal((await call('PUT', path, teacher, { status: 'approved' })).status, 403);
  assert.equal((await call('PUT', path, reviewer, { status: 'rejected' })).status, 400);
  assert.equal((await call('POST', `/scientific/salary/${teacher.id}/finalize`, reviewer, { month: '2026-11' })).status, 409);
  assert.equal((await call('PUT', path, reviewer, { status: 'approved' })).status, 200);
  assert.equal((await call('POST', `/scientific/works/${teacher.id}/grant`, reviewer, { category: 'mentoring', title: 'Direct mentor support', description: 'The teacher completed a verified mentoring program.', date: '2026-12-10', month: '2026-12', url: 'https://example.org/mentoring' })).status, 201);
  assert.equal((await call('POST', '/scientific/penalties', reviewer, { teacherId: teacher.id, month: '2026-12', points: 1.5, reason: 'The scientific report was submitted late.' })).status, 201);
  assert.equal((await call('POST', '/scientific/penalties', reviewer, { teacherId: teacher.id, month: '2026-12', category: 'lessons', percent: 5, points: 0, reason: 'The lesson workload report was incomplete.' })).status, 201);
  const granted = await report('2026-12', teacher.id); assert.equal(granted[0].bonusPercent, 5); assert.equal(granted[0].penaltyPercent, 5); assert.equal(granted[0].penaltyAmount, 500000); assert.equal(granted[0].totalSalary, 10000000);
  const [row] = await report('2026-11', teacher.id); assert.equal(row.totalSalary, 10500000);
  const foreign = await call('GET', '/scientific/report?month=2026-11', other); assert.equal(foreign.body.rows[0].works.length, 0);
  assert.equal((await call('POST', `/scientific/salary/${teacher.id}/finalize`, reviewer, { month: '2026-11' })).status, 201);
  assert.equal((await call('POST', `/scientific/salary/${teacher.id}/finalize`, reviewer, { month: '2026-11' })).status, 409);
  assert.equal((await call('PUT', path, reviewer, { status: 'rejected', reviewNote: 'Late review' })).status, 409);
  await User.updateOne({ _id: teacher._id }, { position: 'professor' });
  const [changed] = await report('2026-11', teacher.id); assert.equal(changed.finalized.totalSalary, 10500000);
});
test('source works feed the correct month; unapproved protocols do not earn bonus', async () => {
  const subject = await Subject.create({ name: 'Science source test', responsibleTeacher: other._id });
  await Doc.create({ type: 'article', title: 'Approved article sample', authors: [other._id], publishedAt: '2026-12-05', status: 'approved' });
  await Doc.create({ type: 'article', title: 'Rejected article sample', authors: [other._id], publishedAt: '2026-12-05', status: 'rejected' });
  await Topic.create({ subject: subject._id, semester: '2026-fall', title: 'Lesson resource', kind: 'lecture', createdBy: teacher._id, resource: { name: 'test.pdf', data: 'JVBERi0=', uploadedAt: '2026-12-06', uploadedBy: other._id } });
  const lesson = await Lesson.create({ teacher: other._id, subject: subject._id, groups: [], date: '2026-12-04', startTime: '08:30', endTime: '09:50', attendanceTakenAt: new Date() });
  const open = await OpenLesson.create({ lesson: lesson._id, teacher: other._id, kind: 'open', title: 'Open lesson sample', topic: 'Test topic', status: 'approved', protocolStatus: 'uploaded' });
  let [row] = await report('2026-12', other.id); assert.equal(row.bonusPercent, 10); assert.equal(row.monthlyHours, 2);
  await OpenLesson.updateOne({ _id: open._id }, { protocolStatus: 'approved' });
  [row] = await report('2026-12', other.id); assert.equal(row.bonusPercent, 15);
  const topic = await Topic.findOne({ subject: subject._id });
  assert.equal((await call('GET', `/scientific/evidence/lms/${topic.id}`, reviewer)).status, 200);
  await OpenLesson.updateOne({ _id: open._id }, { protocolStatus: 'draft', protocol: { name: 'private.pdf', data: 'data:application/pdf;base64,JVBERi0=' } });
  assert.equal((await call('GET', `/scientific/evidence/open_lesson/${open.id}`, reviewer)).status, 403);
  assert.equal((await call('GET', `/scientific/evidence/open_lesson/${open.id}`, other)).status, 200);
  assert.equal((await report('2026-10', other.id))[0].bonusPercent, 0);
});

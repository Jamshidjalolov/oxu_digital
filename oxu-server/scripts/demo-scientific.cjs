// Explicit, repeatable demo fixture. Uses only the project's local demo database.
const path = require('node:path');
const fs = require('node:fs');
const net = require('node:net');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Department = require('../src/models/Department');
const Subject = require('../src/models/Subject');
const Group = require('../src/models/Group');
const Topic = require('../src/models/SubjectTopic');
const Doc = require('../src/models/AcademicDocument');
const Work = require('../src/models/MonthlyWork');
const Lesson = require('../src/models/Lesson');
const OpenLesson = require('../src/models/OpenLesson');
const { positions } = require('../src/scientific-policy');
const { report } = require('../src/scientific-report');
function pdf(text) {
  const stream = `BT /F1 16 Tf 50 760 Td (${text}) Tj 0 -30 Td (DEMO ONLY - OXU Digital scientific salary example) Tj ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
  let textPdf = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(textPdf)); textPdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(textPdf);
  textPdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('') + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(textPdf).toString('base64');
}
let mongo;
async function main() {
  if (process.env.MONGO_URI) await mongoose.connect(process.env.MONGO_URI);
  else {
    await new Promise((resolve, reject) => { const server = net.createServer(); server.once('error', () => reject(new Error('Stop the demo API on port 5000 before seeding.'))); server.listen(5000, '0.0.0.0', () => server.close(resolve)); });
    const dbPath = path.resolve(__dirname, '../../.local-data/mongo'); fs.mkdirSync(dbPath, { recursive: true });
    mongo = await MongoMemoryServer.create({ binary: { downloadDir: path.resolve(__dirname, '../node_modules/.cache/mongodb-memory-server') }, instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'oxu_demo' } });
    await mongoose.connect(mongo.getUri('oxu_demo'));
  }
  const hash = await bcrypt.hash('IlmiyDemo2026!', 10);
  const department = await Department.findOneAndUpdate({ code: 'DEMO-ILM' }, { $setOnInsert: { name: 'DEMO — Ilmiy bo‘lim namunalari', active: true } }, { new: true, upsert: true });
  async function account(phone, fullName, role, position = '') {
    const existing = await User.findOne({ phone });
    if (existing && !existing.fullName.startsWith('DEMO —')) throw Error(`Phone ${phone} belongs to an existing non-demo account; no changes made to it.`);
    return User.findOneAndUpdate({ phone }, { $setOnInsert: { fullName, role, position, department: role === 'teacher' ? department._id : null, password: hash, approved: true } }, { new: true, upsert: true });
  }
  const reviewer = await account('908880000', 'DEMO — Ilmiy bo‘lim xodimi', 'scientific');
  const month = '2026-12', day = `${month}-05`;
  const data = pdf('Scientific work and teaching evidence');
  let i = 0;
  for (const [position, rate] of Object.entries(positions)) {
    i++;
    const teacher = await account(`90888000${i}`, `DEMO — ${rate.label}`, 'teacher', position);
    const subject = await Subject.findOneAndUpdate({ name: `DEMO — Ilmiy amaliyot ${i}` }, { $setOnInsert: { code: `DEMO-SCI-${i}`, department: department.name, responsibleTeacher: teacher._id, semester: 1 } }, { new: true, upsert: true });
    await User.updateOne({ _id: teacher._id }, { $addToSet: { subjects: subject._id } });
    const group = await Group.findOneAndUpdate({ name: `DEMO-ILM-${i}` }, { $setOnInsert: { mentor: teacher._id, mentorAssignedAt: new Date(`${day}T06:00:00Z`), department: department.name } }, { new: true, upsert: true });
    for (const [category, title] of [['social', 'Ta’lim loyihasining ijtimoiy tarmoqdagi taqdimoti'], ['mentoring', `${group.name} shogirdlari bilan ilmiy mashg‘ulot`], ['responsibility', 'Oylik vazifalar va mas’uliyat hisoboti']]) {
      const status = i === 6 && category === 'responsibility' ? 'pending' : i === 3 && category === 'social' ? 'rejected' : 'approved';
      await Work.updateOne({ teacher: teacher._id, category, date: day, url: `https://example.org/demo-science/${i}/${category}` }, { $setOnInsert: { title: `DEMO — ${title}`, description: 'DEMO NAMUNA: bu oylik maosh va ustama hisobini tushuntirish uchun kiritilgan sinov hisoboti. Havola namunaviy; haqiqiy faoliyat dalili emas.', status, reviewNote: status === 'rejected' ? 'DEMO: dalillar yetarli emas; shu sabab 5% ustama berilmadi.' : 'DEMO sinov yozuvi', reviewedBy: status === 'pending' ? null : reviewer._id, reviewedAt: status === 'pending' ? null : new Date() } }, { upsert: true });
    }
    await Doc.updateOne({ title: `DEMO — ${rate.label} ilmiy maqolasi`, authors: teacher._id }, { $setOnInsert: { type: 'article', authors: [teacher._id], department: department._id, journal: 'DEMO ilmiy jurnal', publishedAt: new Date(`${day}T07:00:00Z`), status: 'approved', file: { name: `demo-article-${i}.pdf`, data: `data:application/pdf;base64,${data}` }, reviewedBy: reviewer._id, reviewedAt: new Date() } }, { upsert: true });
    await Topic.updateOne({ subject: subject._id, semester: '2026-fall', title: 'DEMO — Ilmiy tadqiqot metodlari', kind: 'lecture' }, { $setOnInsert: { createdBy: teacher._id, resource: { name: `demo-lms-${i}.pdf`, title: 'DEMO o‘quv materiali', data, uploadedAt: new Date(`${day}T08:00:00Z`), uploadedBy: teacher._id } } }, { upsert: true });
    const lesson = await Lesson.findOneAndUpdate({ teacher: teacher._id, subject: subject._id, date: day, pairNumber: 1 }, { $setOnInsert: { groups: [group._id], startTime: '08:30', endTime: '09:50', type: 'Amaliyot', building: 'DEMO bino', room: `DEMO-${i}`, attendanceTakenAt: new Date(`${day}T04:00:00Z`), attendanceTakenBy: teacher._id } }, { new: true, upsert: true });
    await OpenLesson.updateOne({ lesson: lesson._id }, { $setOnInsert: { teacher: teacher._id, kind: i % 2 ? 'open' : 'travelling', title: `DEMO — ${rate.label} ochiq darsi`, topic: 'DEMO ilmiy izlanish mashg‘uloti', groups: [group._id], status: 'approved', protocolStatus: i === 4 ? 'rejected' : 'approved', protocol: { name: `demo-protocol-${i}.pdf`, data: `data:application/pdf;base64,${data}`, title: 'DEMO bayonnoma', submittedAt: new Date(`${day}T09:00:00Z`) }, protocolReviewNote: i === 4 ? 'DEMO: bayonnoma to‘liq emas.' : 'DEMO tasdiq', protocolReviewedBy: reviewer._id, protocolReviewedAt: new Date() } }, { upsert: true });
  }
  const rows = (await report(month)).filter(r => r.fullName.startsWith('DEMO —'));
  console.log(JSON.stringify({ month, reviewerPhone: reviewer.phone, password: 'IlmiyDemo2026!', rows: rows.map(r => ({ name: r.fullName, base: r.baseSalary, percent: r.bonusPercent, salary: r.totalSalary, works: r.works.length })) }, null, 2));
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

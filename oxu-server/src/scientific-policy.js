const positions = {
  trainee: { label: 'Stajyor o‘qituvchi', salary: 10000000, annualHours: 850 },
  assistant: { label: 'Assistent', salary: 12000000, annualHours: 800 },
  senior: { label: 'Katta o‘qituvchi', salary: 15000000, annualHours: 700 },
  phd: { label: 'PhD dotsent', salary: 20000000, annualHours: 600 },
  dsc: { label: 'DSc', salary: 27000000, annualHours: 500 },
  professor: { label: 'Professor', salary: 35000000, annualHours: 400 },
};
const categories = {
  article: { label: 'Maqola', percent: 5 },
  social: { label: 'Ijtimoiy tarmoqlardagi faollik', percent: 5 },
  open_lesson: { label: 'Ochiq / sayyor dars', percent: 5 },
  mentoring: { label: 'Ustoz-shogird', percent: 5 },
  lms: { label: 'LMS', percent: 5 },
  responsibility: { label: 'Mas’uliyat', percent: 10 },
};
function calculate(position, works) {
  const rate = positions[position] || null;
  const bonuses = Object.entries(categories).map(([key, rule]) => {
    const eligible = works.filter(w => w.category === key && w.status === 'approved');
    const earned = eligible.length > 0;
    return { key, ...rule, count: eligible.length, earned, amount: rate && earned ? rate.salary * rule.percent / 100 : 0 };
  });
  const bonusPercent = bonuses.reduce((sum, b) => sum + (b.earned ? b.percent : 0), 0);
  const bonusAmount = bonuses.reduce((sum, b) => sum + b.amount, 0);
  return { configured: Boolean(rate), position, positionLabel: rate?.label || 'Lavozim belgilanmagan', baseSalary: rate?.salary || 0, annualHours: rate?.annualHours || 0, bonusPercent, bonusAmount, totalSalary: (rate?.salary || 0) + bonusAmount, bonuses };
}
module.exports = { positions, categories, calculate };

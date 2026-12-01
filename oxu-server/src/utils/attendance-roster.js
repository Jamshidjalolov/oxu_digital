const User = require('../models/User');

function attendanceRoster(groupIds) {
  return User.find({ role: 'student', approved: true, group: { $in: groupIds } })
    .select('fullName group')
    .sort({ fullName: 1 })
    .lean();
}

module.exports = attendanceRoster;

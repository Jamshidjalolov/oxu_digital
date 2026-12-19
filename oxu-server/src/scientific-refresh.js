const User = require('./models/User');

// Only a refresh signal is broadcast; report data still requires role-scoped authorization.
module.exports = function scientificRefresh(req, res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
      /^\/(documents|open-lessons|pedagog-subjects|admin\/users|teacher\/lessons)(\/|$)/.test(req.path)) {
    res.once('finish', async () => {
      if (res.statusCode >= 400) return;
      try {
        const reviewers = await User.find({ role: { $in: ['admin', 'scientific'] }, approved: true }).select('_id');
        require('./realtime').publish(reviewers.map(user => user._id));
      } catch (error) { console.error('Ilmiy hisobot yangilanishi yuborilmadi:', error.message); }
    });
  }
  next();
};

const DEFAULT_JWT_SECRET = 'oxu_digital_secret_key_2026';

function assertMongoUri(uri) {
  if (typeof uri !== 'string' || !/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
    throw new Error('Production uchun MONGO_URI belgilang');
  }
  if (/^mongodb\+srv:\/\//i.test(uri)) return;

  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error('Production MONGO_URI noto‘g‘ri');
  }
  const tls = parsed.searchParams.get('tls') || parsed.searchParams.get('ssl');
  if (!['true', '1'].includes(String(tls).toLowerCase())) {
    throw new Error('Production MongoDB ulanishi TLS bilan himoyalangan bo‘lishi kerak');
  }
}

function assertAllowedOrigins(value) {
  const origins = typeof value === 'string' ? value.split(',').map((item) => item.trim()) : [];
  if (!origins.length || origins.some((origin) => !origin)) {
    throw new Error('Production uchun ALLOWED_ORIGINS belgilang');
  }
  for (const origin of origins) {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error('ALLOWED_ORIGINS faqat HTTPS originlardan iborat bo‘lishi kerak');
    }
    if (parsed.protocol !== 'https:' || parsed.origin !== origin || parsed.username || parsed.password) {
      throw new Error('ALLOWED_ORIGINS faqat aniq HTTPS originlardan iborat bo‘lishi kerak');
    }
  }
}

function assertSecret(name, value) {
  if (typeof value !== 'string' || Buffer.byteLength(value) < 32) {
    throw new Error(`${name} kamida 32 baytli tasodifiy secret bo‘lishi kerak`);
  }
}

function validateProductionConfig(env = process.env) {
  if (env.NODE_ENV !== 'production') return;

  if (env.JWT_SECRET === DEFAULT_JWT_SECRET) {
    throw new Error('Standart JWT_SECRET production’da ishlatilmaydi');
  }
  assertSecret('JWT_SECRET', env.JWT_SECRET);
  assertMongoUri(env.MONGO_URI);
  assertAllowedOrigins(env.ALLOWED_ORIGINS);

  if (env.TELEGRAM_BOT_TOKEN) assertSecret('BOT_LINK_SECRET', env.BOT_LINK_SECRET);

  const vapidValues = [env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY, env.VAPID_SUBJECT];
  if (vapidValues.some(Boolean) && !vapidValues.every(Boolean)) {
    throw new Error('Web Push uchun VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY va VAPID_SUBJECT birgalikda sozlanishi kerak');
  }
}

module.exports = { validateProductionConfig };

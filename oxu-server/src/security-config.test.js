const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProductionConfig } = require('./security-config');

const validConfig = {
  NODE_ENV: 'production',
  JWT_SECRET: 's'.repeat(48),
  MONGO_URI: 'mongodb+srv://user:password@cluster.example.mongodb.net/oxu',
  ALLOWED_ORIGINS: 'https://oxu.example.com',
};

test('production accepts strong secrets, TLS MongoDB and exact HTTPS origins', () => {
  assert.doesNotThrow(() => validateProductionConfig(validConfig));
});

test('production rejects weak JWT secrets and non-TLS MongoDB connections', () => {
  assert.throws(() => validateProductionConfig({ ...validConfig, JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.throws(() => validateProductionConfig({
    ...validConfig,
    MONGO_URI: 'mongodb://user:password@db.example.com/oxu',
  }), /TLS/);
});

test('production rejects wildcard, non-HTTPS and path-based CORS origins', () => {
  for (const origin of ['*', 'http://oxu.example.com', 'https://oxu.example.com/path']) {
    assert.throws(() => validateProductionConfig({ ...validConfig, ALLOWED_ORIGINS: origin }), /ALLOWED_ORIGINS/);
  }
});

test('Telegram and web push secrets must be configured as complete strong sets', () => {
  assert.throws(() => validateProductionConfig({
    ...validConfig,
    TELEGRAM_BOT_TOKEN: 'configured',
    BOT_LINK_SECRET: 'short',
  }), /BOT_LINK_SECRET/);
  assert.throws(() => validateProductionConfig({
    ...validConfig,
    VAPID_PUBLIC_KEY: 'configured',
  }), /VAPID/);
});

test('development does not require production secrets', () => {
  assert.doesNotThrow(() => validateProductionConfig({ NODE_ENV: 'development' }));
});

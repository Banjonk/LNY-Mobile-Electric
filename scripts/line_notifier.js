// scripts/line_notifier.js - ส่งรายงานสรุปเข้า LINE Messaging API
const https = require('https');

function sendLineMessage(text) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const userId = process.env.LINE_ADMIN_USER_ID;

  if (!token || !userId) {
    console.log('⚠️ ไม่พบ LINE_CHANNEL_ACCESS_TOKEN หรือ LINE_ADMIN_USER_ID ข้ามการส่งแจ้งเตือน');
    return Promise.resolve();
  }

  const payload = JSON.stringify({
    to: userId,
    messages: [{ type: 'text', text }]
  });

  const options = {
    hostname: 'api.line.me',
    path: '/v2/bot/message/push',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'Content-Length': Buffer.byteLength(payload)
    }
  };

  return new Promise((resolve) => {
    const req = https.request(options, (res) => {
      console.log(`📲 LINE API Status: ${res.statusCode}`);
      res.on('data', () => {});
      res.on('end', resolve);
    });
    req.on('error', (err) => {
      console.error('❌ LINE API Error:', err.message);
      resolve();
    });
    req.write(payload);
    req.end();
  });
}

module.exports = { sendLineMessage };
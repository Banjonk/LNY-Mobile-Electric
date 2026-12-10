// scripts/run_pipeline.js - LNY Mobile & Electric Nightly Sentinel Bot
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { sendLineMessage } = require('./line_notifier');

const DB_DIR = path.join(__dirname, '..', 'database');
const AFFILIATES_JSON = path.join(DB_DIR, 'affiliates.json');
const AFFILIATES_JS = path.join(DB_DIR, 'affiliates.js');
const HOT_DEALS_JSON = path.join(DB_DIR, 'hot_deals.json');
const HOT_DEALS_JS = path.join(DB_DIR, 'hot_deals.js');

// ฟังก์ชันเช็กสถานะลิงก์ (รองรับ Redirect ของ atth.me)
function checkUrlStatus(url, maxRedirects = 5) {
  return new Promise((resolve) => {
    if (maxRedirects <= 0) return resolve({ ok: true, status: 302 });
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LNYSentinelBot/1.0)' },
      timeout: 12000
    }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).href;
        res.resume();
        return resolve(checkUrlStatus(nextUrl, maxRedirects - 1));
      }
      res.resume();
      resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode });
    });
    req.on('error', () => resolve({ ok: false, status: 'ERR' }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 'TIMEOUT' }); });
  });
}

// ดึงหัวข้อข่าวเปิดตัวมือถือ/ไอทีล่าสุดจาก RSS Feed (DroidSans)
function fetchLatestTechHeadline() {
  return new Promise((resolve) => {
    https.get('https://droidsans.com/feed/', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LNYSentinelBot/1.0)' },
      timeout: 10000
    }, (res) => {
      let xml = '';
      res.on('data', chunk => xml += chunk);
      res.on('end', () => {
        const itemMatch = xml.match(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i);
        if (itemMatch && itemMatch[1]) {
          resolve(itemMatch[1].trim());
        } else {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

async function main() {
  console.log('🚀 เริ่มรัน LNY Mobile & Electric Sentinel Bot...');
  const nowThai = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });

  // 1. ตรวจสอบลิงก์ใน database/affiliates.json
  const affiliates = JSON.parse(fs.readFileSync(AFFILIATES_JSON, 'utf8'));
  let okCount = 0;
  const brokenList = [];

  for (const item of affiliates) {
    const result = await checkUrlStatus(item.url);
    item.lastChecked = nowThai;
    item.linkActive = result.ok;
    if (result.ok) {
      okCount++;
    } else {
      brokenList.push(`${item.name} (${result.status})`);
    }
  }

  // บันทึกกลับลงทั้ง affiliates.json และ affiliates.js
  fs.writeFileSync(AFFILIATES_JSON, JSON.stringify(affiliates, null, 2), 'utf8');
  fs.writeFileSync(AFFILIATES_JS, `// Auto-updated by LNY Sentinel Bot (${nowThai})\nwindow.LNY_AFFILIATES = ${JSON.stringify(affiliates, null, 2)};\n`, 'utf8');

  // 2. อัปเดตข่าว/เทรนด์มือถือล่าสุดลง hot_deals (สไลด์โชว์)
  const hotDeals = JSON.parse(fs.readFileSync(HOT_DEALS_JSON, 'utf8'));
  const latestNews = await fetchLatestTechHeadline();

  if (latestNews && hotDeals.length > 0) {
    hotDeals[0].tag = `TECH TREND UPDATE • ${nowThai.split(' ')[0]}`;
    hotDeals[0].desc = `อัปเดตวงการไอที: "${latestNews}" — เช็กราคามือถือและโปรโมชันล่าสุดจาก Samsung, OPPO, Advice, Power Buy ได้ที่นี่`;
    fs.writeFileSync(HOT_DEALS_JSON, JSON.stringify(hotDeals, null, 2), 'utf8');
    fs.writeFileSync(HOT_DEALS_JS, `// Auto-updated by LNY Sentinel Bot (${nowThai})\nwindow.LNY_HOT_DEALS = ${JSON.stringify(hotDeals, null, 2)};\n`, 'utf8');
  }

  // 3. สรุปรายงานส่งเข้า LINE
  let report = `⚡ รายงาน LNY Mobile & Electric Bot\n`;
  report += `🕒 เวลา: ${nowThai}\n`;
  report += `✅ ลิงก์พร้อมใช้งาน: ${okCount}/${affiliates.length} แบรนด์\n`;
  if (latestNews) {
    report += `📱 อัปเดตสไลด์โชว์: ${latestNews}\n`;
  }
  if (brokenList.length > 0) {
    report += `🚨 ลิงก์มีปัญหา (${brokenList.length}):\n- ${brokenList.join('\n- ')}`;
  } else {
    report += `🎉 ทุกลิงก์ทำงานปกติ 100%`;
  }

  console.log(report);
  await sendLineMessage(report);
}

main();
// scripts/run_pipeline.js - LNY Mobile & Electric Auto-Crawler & Sentinel Bot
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

// คีย์เวิร์ดพื้นฐานแยกตามหมวดหมู่เพื่อให้ช่อง Search ค้นหาเจอทุกคำ
const CATEGORY_KEYWORDS = {
  mobile: 'สมาร์ทโฟน มือถือ โทรศัพท์ 5G iphone galaxy oppo xiaomi vivo realme เคส สายชาร์จ',
  computer: 'คอมพิวเตอร์ โน้ตบุ๊ก notebook laptop macbook ipad การ์ดจอ จอคอม คอมประกอบ เกมมิ่ง',
  appliance: 'เครื่องใช้ไฟฟ้า แอร์ ตู้เย็น เครื่องซักผ้า ทีวี tv oled เครื่องดูดฝุ่น ไมโครเวฟ พัดลม',
  installment: 'ผ่อนมือถือ ผ่อนสินค้า ไม่ใช้บัตรเครดิต มือสอง หลุดจำนำ ราคาถูก',
  gaming: 'เติมเกม คูปอง rov free fire pubg valorant บัตรเติมเงิน'
};

// รูปภาพสำรองมาตรฐานกรณีเว็บปลายทางบล็อกการดึง og:image
const FALLBACK_IMAGES = {
  mobile: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
  computer: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80',
  appliance: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
  installment: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=800&q=80',
  gaming: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80'
};

// วิ่งตามลิงก์ Affiliate และกวาดข้อมูลหน้าปลายทาง (สถานะลิงก์ + รูป og:image + หัวข้อโปรโมชัน)
function crawlLandingPage(url, maxRedirects = 6) {
  return new Promise((resolve) => {
    if (maxRedirects <= 0) return resolve({ ok: true, status: 302, image: null, pageTitle: null });
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'th-TH,th;q=0.9,en;q=0.8'
      },
      timeout: 15000
    }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).href;
        res.resume();
        return resolve(crawlLandingPage(nextUrl, maxRedirects - 1));
      }

      if (res.statusCode >= 400) {
        res.resume();
        return resolve({ ok: false, status: res.statusCode, image: null, pageTitle: null });
      }

      let html = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        if (html.length < 150000) html += chunk; // อ่านเฉพาะส่วน <head> เพื่อความเร็ว
      });
      res.on('end', () => {
        // ดึง og:image
        const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
          || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
        let imageUrl = ogImgMatch ? ogImgMatch[1].trim() : null;
        if (imageUrl && imageUrl.startsWith('//')) imageUrl = 'https:' + imageUrl;
        if (imageUrl && !imageUrl.startsWith('http')) {
          try { imageUrl = new URL(imageUrl, url).href; } catch (e) { imageUrl = null; }
        }

        // ดึงหัวข้อโปรโมชันจาก og:title หรือ <title>
        const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
          || html.match(/<title[^>]*>([^<]+)<\/title>/i);
        const pageTitle = ogTitleMatch ? ogTitleMatch[1].replace(/\s+/g, ' ').trim() : null;

        resolve({ ok: true, status: res.statusCode, image: imageUrl, pageTitle });
      });
    });

    req.on('error', () => resolve({ ok: false, status: 'ERR', image: null, pageTitle: null }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 'TIMEOUT', image: null, pageTitle: null }); });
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
        resolve(itemMatch && itemMatch[1] ? itemMatch[1].trim() : null);
      });
    }).on('error', () => resolve(null));
  });
}

async function main() {
  console.log('🚀 เริ่มรัน LNY Mobile & Electric Auto-Crawler Bot...');
  const nowThai = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });

  // 1. กวาดข้อมูลรูปภาพและอัปเดตคลังข้อมูล database/affiliates.json
  const affiliates = JSON.parse(fs.readFileSync(AFFILIATES_JSON, 'utf8'));
  let okCount = 0;
  let imgCount = 0;
  const brokenList = [];

  for (const item of affiliates) {
    console.log(`🔍 กำลังตรวจสอบและกวาดข้อมูล: ${item.name}...`);
    const result = await crawlLandingPage(item.url);
    item.lastChecked = nowThai;
    item.linkActive = result.ok;

    // เติมรูปภาพ (ถ้าเว็บปลายทางมี og:image ให้ใช้ของจริง ถ้าไม่มีให้ใช้รูปหมวดหมู่มาตรฐาน)
    if (result.image && result.image.startsWith('http')) {
      item.image = result.image;
      imgCount++;
    } else if (!item.image) {
      item.image = FALLBACK_IMAGES[item.category] || FALLBACK_IMAGES.mobile;
    }

    // เติมหัวข้อโปรโมชันล่าสุดและคีย์เวิร์ดค้นหา
    if (result.pageTitle && result.pageTitle.length > 4 && !result.pageTitle.includes('Access Denied') && !result.pageTitle.includes('Just a moment')) {
      item.promoTitle = result.pageTitle;
    }
    item.keywords = `${item.name} ${item.highlight} ${item.desc} ${item.promoTitle || ''} ${CATEGORY_KEYWORDS[item.category] || ''}`.toLowerCase();

    if (result.ok) {
      okCount++;
    } else {
      brokenList.push(`${item.name} (${result.status})`);
    }
  }

  fs.writeFileSync(AFFILIATES_JSON, JSON.stringify(affiliates, null, 2), 'utf8');
  fs.writeFileSync(AFFILIATES_JS, `// Auto-crawled by LNY Sentinel Bot (${nowThai})\nwindow.LNY_AFFILIATES = ${JSON.stringify(affiliates, null, 2)};\n`, 'utf8');

  // 2. อัปเดตสไลด์โชว์ด้านบน (ให้สไลด์แรกเป็น banner.jpg เสมอ)
  let hotDeals = [];
  if (fs.existsSync(HOT_DEALS_JSON)) {
    try { hotDeals = JSON.parse(fs.readFileSync(HOT_DEALS_JSON, 'utf8')); } catch (e) { hotDeals = []; }
  }
  const latestNews = await fetchLatestTechHeadline();

  const mainBannerSlide = {
    id: 'main-banner',
    image: 'banner.jpg',
    tag: `LNY MOBILE & ELECTRIC • ${nowThai.split(' ')[0]}`,
    title: 'ศูนย์รวมดีลสินค้าไอที มือถือ & เครื่องใช้ไฟฟ้า',
    desc: latestNews ? `อัปเดตวงการไอที: "${latestNews}" — เช็กโปรโมชันผ่อน 0% จากแบรนด์ทางการ` : 'รวมโปรโมชันที่ดีที่สุดจาก Advice, Samsung, OPPO, Power Buy, TG Fone, Lenovo, Electrolux, LG',
    url: '#dealsGrid'
  };

  if (hotDeals.length === 0) {
    hotDeals = [mainBannerSlide];
  } else {
    hotDeals[0] = { ...hotDeals[0], ...mainBannerSlide };
  }

  fs.writeFileSync(HOT_DEALS_JSON, JSON.stringify(hotDeals, null, 2), 'utf8');
  fs.writeFileSync(HOT_DEALS_JS, `// Auto-updated by LNY Sentinel Bot (${nowThai})\nwindow.LNY_HOT_DEALS = ${JSON.stringify(hotDeals, null, 2)};\n`, 'utf8');

  // 3. ส่งรายงานเข้า LINE
  let report = `⚡ รายงาน LNY Mobile & Electric Bot\n`;
  report += `🕒 เวลา: ${nowThai}\n`;
  report += `✅ ลิงก์พร้อมใช้งาน: ${okCount}/${affiliates.length} แบรนด์\n`;
  report += `🖼️ กวาดรูปโปรโมชันจริงได้: ${imgCount} แบรนด์\n`;
  if (latestNews) {
    report += `📱 เทรนด์ไอที: ${latestNews}\n`;
  }
  if (brokenList.length > 0) {
    report += `🚨 ลิงก์มีปัญหา (${brokenList.length}):\n- ${brokenList.join('\n- ')}`;
  } else {
    report += `🎉 คลังข้อมูล JSON และรูปภาพอัปเดตครบ 100%`;
  }

  console.log(report);
  await sendLineMessage(report);
}

main();

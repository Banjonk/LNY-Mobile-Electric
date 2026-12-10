// LNY Mobile & Electric - Frontend Application Engine
let allDeals = [];
let currentCategory = 'all';
let currentSlide = 0;

document.addEventListener('DOMContentLoaded', () => {
  renderHeroBanner();
  initFilters();
  initCalculator();
  loadDeals();
});

// 1. แสดงภาพแบนเนอร์หลัก (banner.jpg) ในกล่องด้านบนสุดทันที
function renderHeroBanner() {
  const heroContainer = document.getElementById('heroSlides');
  if (!heroContainer) return;

  heroContainer.innerHTML = `
    <div class="hero-slide relative w-full h-56 sm:h-72 md:h-96 rounded-2xl overflow-hidden border border-cyan-500/30 shadow-xl group">
      <img src="banner.jpg" alt="LNY Mobile & Electric ศูนย์รวมดีลสินค้าไอที มือถือ และเครื่องใช้ไฟฟ้า"
        class="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105" />
      <div class="absolute inset-0 bg-gradient-to-t from-[#071128]/90 via-transparent to-transparent flex items-end p-4 sm:p-6">
        <div class="flex flex-wrap items-center justify-between w-full gap-3">
          <p class="text-xs sm:text-sm text-cyan-200 font-medium drop-shadow">
            รวมโปรโมชันจากร้านค้าทางการ: Samsung • Advice • OPPO • Power Buy • Lenovo • LG
          </p>
          <a href="#dealsGrid" class="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs shadow-lg transition">
            ดูดีลทั้งหมด ↓
          </a>
        </div>
      </div>
    </div>
  `;
}

// 2. โหลดข้อมูลจาก database/ (รองรับทั้งเปิดไฟล์ในเครื่อง และโหลด JSON บน GitHub Pages)
async function loadDeals() {
  const grid = document.getElementById('dealsGrid');

  if (Array.isArray(window.LNY_AFFILIATES) && window.LNY_AFFILIATES.length > 0) {
    allDeals = window.LNY_AFFILIATES;
    renderCards();
  }

  if (window.location.protocol.startsWith('http')) {
    try {
      const res = await fetch(`database/affiliates.json?v=${Date.now()}`);
      if (res.ok) {
        const jsonData = await res.json();
        if (Array.isArray(jsonData) && jsonData.length > 0) {
          allDeals = jsonData;
          renderCards();
        }
      }
    } catch (err) {
      console.log('Using database/affiliates.js data.');
    }
  }

  if (allDeals.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full glass-card rounded-2xl p-8 text-center text-sm text-amber-300">
        ยังไม่มีข้อมูลในโฟลเดอร์ database/ กรุณาวางไฟล์ database/affiliates.js หรือ database/affiliates.json
      </div>`;
  }
}

// รูปภาพสำรองตามหมวดหมู่ (ใช้กรณีเพิ่งเปิดเว็บก่อนบอทรันรอบแรก)
const DEFAULT_CAT_IMG = {
  mobile: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
  computer: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80',
  appliance: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
  installment: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=800&q=80',
  gaming: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80'
};

const CAT_SEARCH_ALIAS = {
  mobile: 'สมาร์ทโฟน มือถือ โทรศัพท์ 5g',
  computer: 'คอมพิวเตอร์ โน้ตบุ๊ก laptop macbook ipad',
  appliance: 'เครื่องใช้ไฟฟ้า แอร์ ตู้เย็น เครื่องซักผ้า ทีวี',
  installment: 'ผ่อนมือถือ ผ่อนสินค้า ไม่ใช้บัตร มือสอง',
  gaming: 'เติมเกม คูปอง'
};

// 3. แสดงผลการ์ดแบรนด์พร้อมรูปภาพสินค้าและค้นหาครบทุกหมวดหมู่
function renderCards() {
  const grid = document.getElementById('dealsGrid');
  const keyword = document.getElementById('searchInput').value.trim().toLowerCase();

  const filtered = allDeals.filter(item => {
    const matchCat = currentCategory === 'all' || item.category === currentCategory;
    const searchableText = `${item.name} ${item.highlight} ${item.desc} ${item.promoTitle || ''} ${item.keywords || ''} ${CAT_SEARCH_ALIAS[item.category] || ''}`.toLowerCase();
    const matchText = !keyword || searchableText.includes(keyword);
    return matchCat && matchText;
  });

  document.getElementById('resultCount').textContent = `แสดง ${filtered.length} แบรนด์`;

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-12 text-slate-400">ไม่พบแบรนด์หรือสินค้าที่ค้นหา ลองพิมพ์คำว่า มือถือ, โน้ตบุ๊ก, แอร์ หรือชื่อแบรนด์ครับ</div>`;
    return;
  }

  grid.innerHTML = filtered.map(item => {
    const fallbackImg = DEFAULT_CAT_IMG[item.category] || DEFAULT_CAT_IMG.mobile;
    const cardImg = item.image || fallbackImg;

    return `
    <article class="glass-card rounded-2xl overflow-hidden flex flex-col justify-between group">
      <div>
        <!-- รูปภาพสินค้า/แบนเนอร์ของแบรนด์ -->
        <div class="relative h-40 w-full bg-slate-900 overflow-hidden border-b border-slate-800">
          <img src="${cardImg}" alt="${item.name}" loading="lazy"
            onerror="this.onerror=null;this.src='${fallbackImg}';"
            class="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" />
          <span class="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-950/85 text-cyan-300 border border-cyan-400/40 backdrop-blur-sm">
            ${item.badge}
          </span>
        </div>

        <div class="p-5 space-y-2.5">
          <div>
            <h3 class="text-base font-bold text-white">${item.name}</h3>
            <p class="text-xs font-medium text-cyan-400 mt-0.5">${item.highlight}</p>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">${item.desc}</p>
          ${item.promoTitle ? `<div class="text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-lg px-2.5 py-1.5 line-clamp-2">✨ ล่าสุด: ${item.promoTitle}</div>` : ''}
          ${item.samplePrice ? `<div class="text-xs bg-slate-900/80 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-amber-300">🔥 ${item.samplePrice}</div>` : ''}
        </div>
      </div>

      <div class="px-5 pb-5 pt-2">
        <a href="${item.url}" target="_blank" rel="nofollow sponsored noopener"
          class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition shadow-md">
          ไปยังร้านค้าทางการ →
        </a>
      </div>
    </article>
  `}).join('');
}

// 4. ระบบค้นหาและกรองหมวดหมู่
function initFilters() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', renderCards);
  }

  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => setCategory(btn.dataset.cat));
  });

  document.querySelectorAll('[data-jump-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      setCategory(btn.dataset.jumpCat);
      document.getElementById('dealsGrid').scrollIntoView({ behavior: 'smooth' });
    });
  });
}

function setCategory(cat) {
  currentCategory = cat;
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.cat === cat);
  });
  renderCards();
}

// 5. เครื่องคำนวณกำลังไฟและเบรกเกอร์
function initCalculator() {
  const calcBtn = document.getElementById('calcBtn');
  if (!calcBtn) return;

  calcBtn.addEventListener('click', () => {
    const watts = parseFloat(document.getElementById('wattInput').value) || 0;
    const hours = parseFloat(document.getElementById('hourInput').value) || 0;
    const amps = watts / 220;

    let breaker = '10A (สาย THW 1.5 sq.mm)';
    if (amps > 25) breaker = '32A - 40A (สาย THW 6 - 10 sq.mm)';
    else if (amps > 16) breaker = '20A - 25A (สาย THW 4.0 sq.mm)';
    else if (amps > 10) breaker = '16A (สาย THW 2.5 sq.mm)';

    const unitsPerMonth = (watts / 1000) * hours * 30;
    const estCost = Math.round(unitsPerMonth * 4.5);

    document.getElementById('calcResult').innerHTML =
      `กระแสไฟ: <strong class="text-cyan-400">${amps.toFixed(2)} A</strong> | แนะนำเบรกเกอร์: <strong class="text-emerald-400">${breaker}</strong> | ค่าไฟโดยประมาณ: <strong class="text-amber-400">~${estCost.toLocaleString()} บาท/เดือน</strong>`;
  });
}

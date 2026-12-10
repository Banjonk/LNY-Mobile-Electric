// LNY Mobile & Electric - Frontend Application Engine
let allDeals = [];
let currentCategory = 'all';
let currentSlide = 0;

document.addEventListener('DOMContentLoaded', () => {
  initCarousel();
  initFilters();
  initCalculator();
  loadDeals();
});

// 1. โหลดข้อมูลจาก database/ (รองรับทั้งเปิดไฟล์ตรงๆ ในเครื่อง และโหลด JSON บน GitHub Pages)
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

// 2. แสดงผลการ์ดแบรนด์
function renderCards() {
  const grid = document.getElementById('dealsGrid');
  const keyword = document.getElementById('searchInput').value.trim().toLowerCase();

  const filtered = allDeals.filter(item => {
    const matchCat = currentCategory === 'all' || item.category === currentCategory;
    const matchText = !keyword ||
      item.name.toLowerCase().includes(keyword) ||
      item.highlight.toLowerCase().includes(keyword) ||
      item.desc.toLowerCase().includes(keyword);
    return matchCat && matchText;
  });

  document.getElementById('resultCount').textContent = `แสดง ${filtered.length} แบรนด์`;

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-12 text-slate-400">ไม่พบแบรนด์หรือสินค้าที่ค้นหา ลองเปลี่ยนคำค้นหาใหม่ครับ</div>`;
    return;
  }

  grid.innerHTML = filtered.map(item => `
    <article class="glass-card rounded-2xl p-5 flex flex-col justify-between">
      <div class="space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div class="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center font-bold text-cyan-300 text-base">
            ${item.name.substring(0, 2).toUpperCase()}
          </div>
          <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
            ${item.badge}
          </span>
        </div>
        <div>
          <h3 class="text-base font-bold text-white">${item.name}</h3>
          <p class="text-xs font-medium text-cyan-400 mt-0.5">${item.highlight}</p>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">${item.desc}</p>
        ${item.samplePrice ? `<div class="text-xs bg-slate-900/80 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-amber-300">🔥 อัปเดตราคาล่าสุด: ${item.samplePrice}</div>` : ''}
      </div>
      <div class="pt-4 mt-4 border-t border-slate-800/80">
        <a href="${item.url}" target="_blank" rel="nofollow sponsored noopener"
          class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition">
          ไปยังร้านค้าทางการ →
        </a>
      </div>
    </article>
  `).join('');
}

// 3. ระบบค้นหาและกรองหมวดหมู่
function initFilters() {
  document.getElementById('searchInput').addEventListener('input', renderCards);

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

// 4. ระบบ Hero Slideshow
function initCarousel() {
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.slide-dot');

  const showSlide = (index) => {
    currentSlide = index;
    slides.forEach((s, i) => s.classList.toggle('hidden', i !== index));
    dots.forEach((d, i) => {
      d.classList.toggle('bg-cyan-400', i === index);
      d.classList.toggle('w-6', i === index);
      d.classList.toggle('bg-slate-600', i !== index);
      d.classList.toggle('w-2', i !== index);
    });
  };

  dots.forEach(dot => {
    dot.addEventListener('click', () => showSlide(Number(dot.dataset.slide)));
  });

  setInterval(() => showSlide((currentSlide + 1) % slides.length), 6000);
}

// 5. เครื่องคำนวณกำลังไฟและเบรกเกอร์
function initCalculator() {
  document.getElementById('calcBtn').addEventListener('click', () => {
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
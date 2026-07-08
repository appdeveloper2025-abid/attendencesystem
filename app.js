/* ============================================================
   PART 6 — STORAGE ENGINE & STUDENT MANAGER
   ============================================================ */

'use strict';

/* ── Storage Keys ── */
const KEYS = {
  STUDENTS:   'att_students',
  ATTENDANCE: 'att_records',
  SETTINGS:   'att_settings',
  CLASSES:    'att_classes'
};

/* ── Storage Engine ── */
const DB = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  },
  getObj(key, def = {}) {
    try { return JSON.parse(localStorage.getItem(key)) || def; }
    catch { return def; }
  },
  set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch(e) { console.error('Storage error:', e); return false; }
  },
  remove(key) { localStorage.removeItem(key); },
  clear()     {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('att_seeded_once');
  }
};

/* ── ID Generator ── */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ── Date Helpers ── */
const DateUtil = {
  today()       { return new Date().toISOString().slice(0, 10); },
  now()         { return new Date().toISOString(); },
  fmt(iso)      { return new Date(iso).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' }); },
  fmtShort(iso) { return new Date(iso).toLocaleDateString('en-US', { month:'short', day:'numeric' }); },
  weekStart(iso) {
    const d = new Date(iso);
    d.setDate(d.getDate() - d.getDay());
    return d.toISOString().slice(0, 10);
  },
  weekEnd(iso) {
    const d = new Date(iso);
    d.setDate(d.getDate() + (6 - d.getDay()));
    return d.toISOString().slice(0, 10);
  },
  monthDays(year, month) { return new Date(year, month + 1, 0).getDate(); },
  daysInRange(start, end) {
    const days = [];
    const cur = new Date(start);
    const last = new Date(end);
    while (cur <= last) {
      days.push(cur.toISOString().slice(0, 10));
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  },
  dayName(iso) { return new Date(iso).toLocaleDateString('en-US', { weekday: 'short' }); },
  monthName(n) { return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][n]; }
};

/* ── Settings Manager ── */
const Settings = {
  defaults: {
    schoolName: 'My School',
    className:  'Class 1',
    teacherName:'Teacher',
    workDays:   [1,2,3,4,5],   // Mon–Fri
    theme:      'dark'
  },
  get()       { return DB.getObj(KEYS.SETTINGS, this.defaults); },
  set(data)   { DB.set(KEYS.SETTINGS, { ...this.get(), ...data }); },
  reset()     { DB.set(KEYS.SETTINGS, this.defaults); }
};

/* ── Classes Manager ── */
const Classes = {
  getAll()    { return DB.get(KEYS.CLASSES); },
  add(name)   {
    const list = this.getAll();
    const cls  = { id: uid(), name: name.trim(), createdAt: DateUtil.now() };
    list.push(cls);
    DB.set(KEYS.CLASSES, list);
    return cls;
  },
  remove(id)  { DB.set(KEYS.CLASSES, this.getAll().filter(c => c.id !== id)); },
  names()     { return this.getAll().map(c => c.name); }
};

/* ── Student Manager ── */
const Students = {
  getAll()    { return DB.get(KEYS.STUDENTS); },

  getById(id) { return this.getAll().find(s => s.id === id) || null; },

  getByClass(cls) {
    return cls === 'all'
      ? this.getAll()
      : this.getAll().filter(s => s.class === cls);
  },

  add(data) {
    const list = this.getAll();
    const student = {
      id:        uid(),
      name:      data.name.trim(),
      roll:      data.roll.trim(),
      class:     data.class || 'General',
      gender:    data.gender || 'Other',
      phone:     data.phone  || '',
      email:     data.email  || '',
      address:   data.address|| '',
      avatar:    data.avatar || this._initials(data.name),
      color:     data.color  || this._randomColor(),
      joinDate:  data.joinDate || DateUtil.today(),
      createdAt: DateUtil.now()
    };
    list.push(student);
    DB.set(KEYS.STUDENTS, list);
    return student;
  },

  update(id, data) {
    const list = this.getAll().map(s =>
      s.id === id ? { ...s, ...data, id, updatedAt: DateUtil.now() } : s
    );
    DB.set(KEYS.STUDENTS, list);
    return list.find(s => s.id === id);
  },

  remove(id) {
    DB.set(KEYS.STUDENTS, this.getAll().filter(s => s.id !== id));
    // Also remove attendance records for this student
    const records = Attendance.getAll().filter(r => r.studentId !== id);
    DB.set(KEYS.ATTENDANCE, records);
  },

  search(query) {
    const q = query.toLowerCase();
    return this.getAll().filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.roll.toLowerCase().includes(q) ||
      s.class.toLowerCase().includes(q)
    );
  },

  count()     { return this.getAll().length; },

  _initials(name) {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  },

  _randomColor() {
    const colors = ['#6c63ff','#ff6b9d','#00d4aa','#ffb347','#1e90ff','#ff4757','#2ed573','#a29bfe'];
    return colors[Math.floor(Math.random() * colors.length)];
  }
};

/* ── Attendance Manager ── */
const Attendance = {
  getAll()    { return DB.get(KEYS.ATTENDANCE); },

  getByDate(date) {
    return this.getAll().filter(r => r.date === date);
  },

  getByStudent(studentId) {
    return this.getAll().filter(r => r.studentId === studentId);
  },

  getByStudentAndDate(studentId, date) {
    return this.getAll().find(r => r.studentId === studentId && r.date === date) || null;
  },

  getByRange(start, end) {
    return this.getAll().filter(r => r.date >= start && r.date <= end);
  },

  mark(studentId, date, status, note = '') {
    const all = this.getAll();
    const idx = all.findIndex(r => r.studentId === studentId && r.date === date);
    const record = { id: uid(), studentId, date, status, note, markedAt: DateUtil.now() };
    if (idx >= 0) all[idx] = { ...all[idx], ...record };
    else all.push(record);
    DB.set(KEYS.ATTENDANCE, all);
    return record;
  },

  markBulk(entries, date) {
    // entries: [{ studentId, status, note }]
    entries.forEach(e => this.mark(e.studentId, date, e.status, e.note || ''));
  },

  remove(studentId, date) {
    DB.set(KEYS.ATTENDANCE, this.getAll().filter(
      r => !(r.studentId === studentId && r.date === date)
    ));
  },

  /* ── Stats helpers ── */
  statsForStudent(studentId, start, end) {
    const records = this.getByStudent(studentId).filter(r =>
      (!start || r.date >= start) && (!end || r.date <= end)
    );
    return this._countStatuses(records);
  },

  statsForDate(date) {
    return this._countStatuses(this.getByDate(date));
  },

  statsForRange(start, end) {
    return this._countStatuses(this.getByRange(start, end));
  },

  _countStatuses(records) {
    const out = { present: 0, absent: 0, late: 0, leave: 0, total: records.length };
    records.forEach(r => { if (out[r.status] !== undefined) out[r.status]++; });
    out.pct = out.total ? Math.round((out.present / out.total) * 100) : 0;
    return out;
  },

  /* Daily summary for all students */
  dailySummary(date) {
    const students = Students.getAll();
    const records  = this.getByDate(date);
    return students.map(s => {
      const rec = records.find(r => r.studentId === s.id);
      return { student: s, status: rec ? rec.status : 'unmarked', note: rec ? rec.note : '' };
    });
  },

  /* Monthly data for chart */
  monthlyData(year, month) {
    const days = DateUtil.monthDays(year, month);
    const data = [];
    for (let d = 1; d <= days; d++) {
      const date = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const stats = this.statsForDate(date);
      data.push({ date, day: d, ...stats });
    }
    return data;
  },

  /* Weekly data */
  weeklyData(weekStart) {
    return DateUtil.daysInRange(weekStart, DateUtil.weekEnd(weekStart)).map(date => ({
      date,
      day: DateUtil.dayName(date),
      ...this.statsForDate(date)
    }));
  }
};

/* ============================================================
   PART 7 — UI ENGINE, CHARTS & TOAST SYSTEM
   ============================================================ */

/* ── Toast ── */
const Toast = {
  container: null,
  init() {
    this.container = document.getElementById('toastContainer');
  },
  show(msg, type = 'info', duration = 3000) {
    const icons = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${icons[type]||'ℹ️'}</span><span class="toast-msg">${msg}</span>`;
    this.container.appendChild(el);
    setTimeout(() => {
      el.classList.add('removing');
      el.addEventListener('animationend', () => el.remove());
    }, duration);
  },
  success(m, d) { this.show(m, 'success', d); },
  error(m, d)   { this.show(m, 'error',   d); },
  warning(m, d) { this.show(m, 'warning', d); },
  info(m, d)    { this.show(m, 'info',    d); }
};

/* ── Modal Manager ── */
const Modal = {
  open(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
  },
  close(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('open');
    document.body.style.overflow = '';
  },
  closeAll() {
    document.querySelectorAll('.modal-backdrop.open').forEach(m => {
      m.classList.remove('open');
    });
    document.body.style.overflow = '';
  }
};

/* ── SVG Chart Builder ── */
const Charts = {
  /* Donut chart */
  donut(canvasId, segments, size = 140) {
    const el = document.getElementById(canvasId);
    if (!el) return;
    const total = segments.reduce((s, x) => s + x.value, 0);
    if (!total) { el.innerHTML = '<text x="50%" y="55%" text-anchor="middle" fill="rgba(255,255,255,0.3)" font-size="12">No data</text>'; return; }

    const cx = size / 2, cy = size / 2, r = size * 0.38, inner = size * 0.24;
    let svg = `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">`;
    let startAngle = -Math.PI / 2;

    segments.forEach(seg => {
      if (!seg.value) return;
      const angle = (seg.value / total) * 2 * Math.PI;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(startAngle + angle);
      const y2 = cy + r * Math.sin(startAngle + angle);
      const large = angle > Math.PI ? 1 : 0;
      const ix1 = cx + inner * Math.cos(startAngle);
      const iy1 = cy + inner * Math.sin(startAngle);
      const ix2 = cx + inner * Math.cos(startAngle + angle);
      const iy2 = cy + inner * Math.sin(startAngle + angle);
      svg += `<path d="M${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} L${ix2},${iy2} A${inner},${inner} 0 ${large},0 ${ix1},${iy1} Z"
        fill="${seg.color}" opacity="0.9">
        <title>${seg.label}: ${seg.value}</title>
      </path>`;
      startAngle += angle;
    });

    // Center label
    svg += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" fill="white" font-size="${size*0.13}" font-weight="800">${total}</text>`;
    svg += `<text x="${cx}" y="${cy + size*0.1}" text-anchor="middle" fill="rgba(255,255,255,0.5)" font-size="${size*0.08}">Total</text>`;
    svg += '</svg>';
    el.innerHTML = svg;
  },

  /* Bar chart */
  bar(canvasId, data, opts = {}) {
    const el = document.getElementById(canvasId);
    if (!el) return;
    const { height = 160, color = '#6c63ff', label = '' } = opts;
    const max = Math.max(...data.map(d => d.value), 1);
    const w = 100 / data.length;

    let svg = `<svg viewBox="0 0 100 ${height}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" style="width:100%;height:${height}px">`;

    // Grid lines
    [0.25, 0.5, 0.75, 1].forEach(f => {
      const y = height - (f * (height - 20)) - 10;
      svg += `<line x1="0" y1="${y}" x2="100" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-width="0.3"/>`;
    });

    data.forEach((d, i) => {
      const barH = ((d.value / max) * (height - 30));
      const x = i * w + w * 0.15;
      const bw = w * 0.7;
      const y = height - barH - 20;
      const grad = `g${canvasId}${i}`;
      svg += `<defs><linearGradient id="${grad}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${d.color || color}" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="${d.color || color}" stop-opacity="0.3"/>
      </linearGradient></defs>`;
      svg += `<rect x="${x}" y="${y}" width="${bw}" height="${barH}" rx="2" fill="url(#${grad})">
        <title>${d.label}: ${d.value}</title>
      </rect>`;
      svg += `<text x="${x + bw/2}" y="${height - 4}" text-anchor="middle" fill="rgba(255,255,255,0.4)" font-size="4">${d.label}</text>`;
      if (d.value > 0) {
        svg += `<text x="${x + bw/2}" y="${y - 2}" text-anchor="middle" fill="rgba(255,255,255,0.7)" font-size="4">${d.value}</text>`;
      }
    });

    svg += '</svg>';
    el.innerHTML = svg;
  },

  /* Line chart */
  line(canvasId, datasets, labels, opts = {}) {
    const el = document.getElementById(canvasId);
    if (!el) return;
    const { height = 160 } = opts;
    const n = labels.length;
    if (!n) return;

    const allVals = datasets.flatMap(d => d.data);
    const max = Math.max(...allVals, 1);
    const pad = { t: 16, r: 8, b: 24, l: 8 };
    const W = 300, H = height;
    const gW = W - pad.l - pad.r;
    const gH = H - pad.t - pad.b;

    let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:${height}px">`;

    // Grid
    [0, 0.25, 0.5, 0.75, 1].forEach(f => {
      const y = pad.t + gH * (1 - f);
      svg += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-width="0.5"/>`;
      svg += `<text x="${pad.l}" y="${y - 2}" fill="rgba(255,255,255,0.3)" font-size="6">${Math.round(f * max)}</text>`;
    });

    datasets.forEach(ds => {
      const pts = ds.data.map((v, i) => {
        const x = pad.l + (i / (n - 1 || 1)) * gW;
        const y = pad.t + gH * (1 - v / max);
        return `${x},${y}`;
      });

      // Area fill
      const areaPath = `M${pts[0]} L${pts.join(' L')} L${pad.l + gW},${pad.t + gH} L${pad.l},${pad.t + gH} Z`;
      svg += `<defs><linearGradient id="lg${canvasId}${ds.label}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${ds.color}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${ds.color}" stop-opacity="0"/>
      </linearGradient></defs>`;
      svg += `<path d="${areaPath}" fill="url(#lg${canvasId}${ds.label})"/>`;

      // Line
      svg += `<polyline points="${pts.join(' ')}" fill="none" stroke="${ds.color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;

      // Dots
      ds.data.forEach((v, i) => {
        const x = pad.l + (i / (n - 1 || 1)) * gW;
        const y = pad.t + gH * (1 - v / max);
        svg += `<circle cx="${x}" cy="${y}" r="2.5" fill="${ds.color}" stroke="rgba(15,12,41,0.8)" stroke-width="1">
          <title>${labels[i]}: ${v}</title>
        </circle>`;
      });
    });

    // X labels
    labels.forEach((lbl, i) => {
      const x = pad.l + (i / (n - 1 || 1)) * gW;
      svg += `<text x="${x}" y="${H - 4}" text-anchor="middle" fill="rgba(255,255,255,0.35)" font-size="6">${lbl}</text>`;
    });

    svg += '</svg>';
    el.innerHTML = svg;
  },

  /* Progress ring update */
  updateRing(id, pct, color = '#6c63ff') {
    const el = document.getElementById(id);
    if (!el) return;
    const r = 42, circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;
    el.innerHTML = `
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <circle class="track" cx="50" cy="50" r="${r}"/>
        <circle class="fill" cx="50" cy="50" r="${r}"
          stroke="${color}"
          stroke-dasharray="${circ}"
          stroke-dashoffset="${offset}"
          style="transition:stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1)"/>
      </svg>
      <div class="ring-label">
        <span style="color:${color}">${pct}%</span>
        <span class="ring-sub">Present</span>
      </div>`;
  }
};

/* ── Avatar color helper ── */
const avatarColors = ['#6c63ff','#ff6b9d','#00d4aa','#ffb347','#1e90ff','#ff4757','#2ed573'];
const getAvatarColor = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return avatarColors[Math.abs(hash) % avatarColors.length];
};

/* ── Confirm Dialog ── */
const Confirm = {
  resolve: null,
  show(msg, title = 'Confirm') {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMsg').textContent   = msg;
    Modal.open('confirmModal');
    return new Promise(res => { this.resolve = res; });
  },
  yes()  { this.resolve && this.resolve(true);  Modal.close('confirmModal'); },
  no()   { this.resolve && this.resolve(false); Modal.close('confirmModal'); }
};

/* ============================================================
   PART 8 — PAGE RENDERERS: DASHBOARD & STUDENTS
   ============================================================ */

/* ── Router ── */
const Router = {
  current: 'dashboard',
  pages: {},

  register(name, fn) { this.pages[name] = fn; },

  go(name) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const page = document.getElementById(`page-${name}`);
    const nav  = document.querySelector(`[data-page="${name}"]`);
    if (page) page.classList.add('active');
    if (nav)  nav.classList.add('active');

    document.getElementById('pageTitle').textContent =
      nav ? nav.querySelector('.nav-label').textContent : name;

    this.current = name;
    if (this.pages[name]) this.pages[name]();

    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebarOverlay').classList.remove('active');
    }
  }
};

/* ── Dashboard Page ── */
function renderDashboard() {
  const today     = DateUtil.today();
  const students  = Students.getAll();
  const todayRecs = Attendance.getByDate(today);
  const stats     = Attendance.statsForDate(today);
  const total     = students.length;
  const unmarked  = total - todayRecs.length;

  // Stat cards
  document.getElementById('statTotal').textContent    = total;
  document.getElementById('statPresent').textContent  = stats.present;
  document.getElementById('statAbsent').textContent   = stats.absent;
  document.getElementById('statUnmarked').textContent = unmarked;

  // Attendance % ring
  const pct = total ? Math.round((stats.present / total) * 100) : 0;
  Charts.updateRing('dashRing', pct, pct >= 75 ? '#2ed573' : pct >= 50 ? '#ffa502' : '#ff4757');

  // Weekly bar chart
  const weekStart = DateUtil.weekStart(today);
  const weekData  = Attendance.weeklyData(weekStart);
  Charts.bar('weeklyBarChart', weekData.map(d => ({
    label: d.day.slice(0,2),
    value: d.present,
    color: '#6c63ff'
  })), { height: 140 });

  // Monthly donut
  const d = new Date(today);
  const monthData = Attendance.monthlyData(d.getFullYear(), d.getMonth());
  const mStats = monthData.reduce((acc, day) => {
    acc.present += day.present;
    acc.absent  += day.absent;
    acc.late    += day.late;
    acc.leave   += day.leave;
    return acc;
  }, { present:0, absent:0, late:0, leave:0 });

  Charts.donut('monthDonut', [
    { label:'Present', value: mStats.present, color:'#2ed573' },
    { label:'Absent',  value: mStats.absent,  color:'#ff4757' },
    { label:'Late',    value: mStats.late,     color:'#ffa502' },
    { label:'Leave',   value: mStats.leave,    color:'#1e90ff' }
  ]);

  // Recent activity list
  const recentEl = document.getElementById('recentActivity');
  const recent   = Attendance.getAll()
    .sort((a, b) => b.markedAt.localeCompare(a.markedAt))
    .slice(0, 6);

  if (!recent.length) {
    recentEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div>
      <div class="empty-title">No activity yet</div>
      <div class="empty-desc">Start marking attendance to see activity here</div></div>`;
    return;
  }

  recentEl.innerHTML = recent.map(r => {
    const s = Students.getById(r.studentId);
    if (!s) return '';
    const color = getAvatarColor(s.name);
    return `<div class="att-row">
      <div class="table-avatar" style="background:${color}">${s.avatar}</div>
      <div>
        <div class="att-name">${s.name}</div>
        <div class="att-roll">${s.class} · ${DateUtil.fmtShort(r.date)}</div>
      </div>
      <span class="badge badge-${r.status}">${r.status}</span>
    </div>`;
  }).join('');
}

/* ── Students Page ── */
function renderStudents(filter = '') {
  const list = filter ? Students.search(filter) : Students.getAll();
  const tbody = document.getElementById('studentTableBody');
  const count = document.getElementById('studentCount');
  if (count) count.textContent = `${list.length} student${list.length !== 1 ? 's' : ''}`;

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7">
      <div class="empty-state">
        <div class="empty-icon">👨‍🎓</div>
        <div class="empty-title">${filter ? 'No results found' : 'No students yet'}</div>
        <div class="empty-desc">${filter ? 'Try a different search term' : 'Add your first student using the button above'}</div>
      </div>
    </td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((s, i) => {
    const color = getAvatarColor(s.name);
    const stats = Attendance.statsForStudent(s.id);
    const pct   = stats.total ? Math.round((stats.present / stats.total) * 100) : 0;
    const pctColor = pct >= 75 ? 'var(--success)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)';
    return `<tr>
      <td>${i + 1}</td>
      <td>
        <div class="flex items-center gap-sm">
          <div class="table-avatar" style="background:${color}">${s.avatar}</div>
          <div>
            <div style="font-weight:600">${s.name}</div>
            <div style="font-size:var(--fs-xs);color:var(--text-muted)">${s.email || '—'}</div>
          </div>
        </div>
      </td>
      <td>${s.roll}</td>
      <td>${s.class}</td>
      <td><span class="badge" style="background:rgba(108,99,255,0.15);color:var(--primary-light);border:1px solid rgba(108,99,255,0.3)">${s.gender}</span></td>
      <td>
        <div style="display:flex;align-items:center;gap:8px">
          <div style="flex:1;height:6px;background:rgba(255,255,255,0.08);border-radius:99px;overflow:hidden;min-width:60px">
            <div style="height:100%;width:${pct}%;background:${pctColor};border-radius:99px;transition:width 0.6s ease"></div>
          </div>
          <span style="font-size:var(--fs-xs);color:${pctColor};font-weight:700;min-width:32px">${pct}%</span>
        </div>
      </td>
      <td>
        <div class="table-actions">
          <button class="btn btn-ghost btn-icon btn-sm" title="View" onclick="viewStudent('${s.id}')">👁️</button>
          <button class="btn btn-ghost btn-icon btn-sm" title="Edit" onclick="editStudent('${s.id}')">✏️</button>
          <button class="btn btn-danger btn-icon btn-sm" title="Delete" onclick="deleteStudent('${s.id}')">🗑️</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

/* ── Student Form Handlers ── */
function openAddStudent() {
  document.getElementById('studentFormTitle').textContent = '➕ Add New Student';
  document.getElementById('studentForm').reset();
  document.getElementById('studentFormId').value = '';
  populateClassDropdown('studentClass');
  Modal.open('studentModal');
}

function editStudent(id) {
  const s = Students.getById(id);
  if (!s) return;
  document.getElementById('studentFormTitle').textContent = '✏️ Edit Student';
  document.getElementById('studentFormId').value  = id;
  document.getElementById('sName').value    = s.name;
  document.getElementById('sRoll').value    = s.roll;
  document.getElementById('sGender').value  = s.gender;
  document.getElementById('sPhone').value   = s.phone;
  document.getElementById('sEmail').value   = s.email;
  document.getElementById('sAddress').value = s.address;
  document.getElementById('sJoinDate').value= s.joinDate;
  populateClassDropdown('studentClass', s.class);
  Modal.open('studentModal');
}

async function deleteStudent(id) {
  const s = Students.getById(id);
  if (!s) return;
  const ok = await Confirm.show(`Delete "${s.name}"? All attendance records will also be removed.`, '🗑️ Delete Student');
  if (!ok) return;
  Students.remove(id);
  Toast.success(`${s.name} removed`);
  renderStudents(document.getElementById('studentSearch').value);
  renderDashboard();
}

function viewStudent(id) {
  const s = Students.getById(id);
  if (!s) return;
  const stats  = Attendance.statsForStudent(s.id);
  const color  = getAvatarColor(s.name);
  const pct    = stats.total ? Math.round((stats.present / stats.total) * 100) : 0;
  const pctColor = pct >= 75 ? 'var(--success)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)';

  document.getElementById('viewStudentBody').innerHTML = `
    <div style="text-align:center;margin-bottom:var(--gap-xl)">
      <div class="table-avatar" style="background:${color};width:72px;height:72px;font-size:28px;margin:0 auto var(--gap-md)">${s.avatar}</div>
      <div style="font-size:var(--fs-lg);font-weight:800">${s.name}</div>
      <div style="color:var(--text-muted);font-size:var(--fs-sm)">${s.class} · Roll #${s.roll}</div>
    </div>
    <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:var(--gap-md);margin-bottom:var(--gap-xl)">
      ${[['👤 Gender',s.gender],['📞 Phone',s.phone||'—'],['📧 Email',s.email||'—'],['📅 Joined',DateUtil.fmt(s.joinDate)],['🏠 Address',s.address||'—','full']].map(([l,v,cls])=>`
        <div class="form-group ${cls||''}">
          <div class="form-label">${l}</div>
          <div style="color:var(--text-primary);font-weight:500">${v}</div>
        </div>`).join('')}
    </div>
    <div class="divider"></div>
    <div class="section-heading">📊 Attendance Summary</div>
    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr)">
      ${[['Present',stats.present,'blue'],['Absent',stats.absent,'pink'],['Late',stats.late,'orange'],['Leave',stats.leave,'green']].map(([l,v,c])=>`
        <div class="stat-card ${c}" style="padding:var(--gap-md)">
          <div class="stat-value" style="font-size:var(--fs-xl)">${v}</div>
          <div class="stat-label">${l}</div>
        </div>`).join('')}
    </div>
    <div style="margin-top:var(--gap-lg);display:flex;align-items:center;gap:var(--gap-md)">
      <div style="flex:1;height:8px;background:rgba(255,255,255,0.08);border-radius:99px;overflow:hidden">
        <div style="height:100%;width:${pct}%;background:${pctColor};border-radius:99px"></div>
      </div>
      <span style="color:${pctColor};font-weight:800;font-size:var(--fs-md)">${pct}%</span>
    </div>
    <div style="color:var(--text-muted);font-size:var(--fs-xs);margin-top:4px">Overall attendance rate (${stats.total} records)</div>`;

  Modal.open('viewStudentModal');
}

function saveStudent() {
  const id   = document.getElementById('studentFormId').value;
  const name = document.getElementById('sName').value.trim();
  const roll = document.getElementById('sRoll').value.trim();
  const cls  = document.getElementById('studentClass').value;

  if (!name) { Toast.error('Name is required'); return; }
  if (!roll) { Toast.error('Roll number is required'); return; }

  const data = {
    name, roll, class: cls,
    gender:   document.getElementById('sGender').value,
    phone:    document.getElementById('sPhone').value.trim(),
    email:    document.getElementById('sEmail').value.trim(),
    address:  document.getElementById('sAddress').value.trim(),
    joinDate: document.getElementById('sJoinDate').value || DateUtil.today(),
    avatar:   name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
  };

  if (id) {
    Students.update(id, data);
    Toast.success('Student updated');
  } else {
    // Check duplicate roll
    const existing = Students.getAll().find(s => s.roll === roll && s.class === cls);
    if (existing) { Toast.error('Roll number already exists in this class'); return; }
    Students.add(data);
    Toast.success('Student added successfully');
  }

  Modal.close('studentModal');
  renderStudents(document.getElementById('studentSearch').value);
  renderDashboard();
}

function populateClassDropdown(selectId, selected = '') {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const classes = Classes.getAll();
  const opts = classes.length
    ? classes.map(c => `<option value="${c.name}" ${c.name === selected ? 'selected' : ''}>${c.name}</option>`).join('')
    : `<option value="General" ${selected === 'General' ? 'selected' : ''}>General</option>`;
  sel.innerHTML = opts;
}

/* ============================================================
   PART 9 — ATTENDANCE PAGE & REPORTS ENGINE
   ============================================================ */

/* ── Attendance Page ── */
let attDate = DateUtil.today();
let attClass = 'all';

function renderAttendance() {
  document.getElementById('attDatePicker').value = attDate;
  document.getElementById('attDateLabel').textContent = DateUtil.fmt(attDate);
  populateClassDropdown('attClassFilter', attClass);
  renderAttList();
}

function renderAttList() {
  const students = Students.getByClass(attClass);
  const records  = Attendance.getByDate(attDate);
  const container = document.getElementById('attList');
  const saveBtn   = document.getElementById('saveAttBtn');

  // Update summary chips
  const stats = Attendance.statsForDate(attDate);
  document.getElementById('attSumPresent').textContent = stats.present;
  document.getElementById('attSumAbsent').textContent  = stats.absent;
  document.getElementById('attSumLate').textContent    = stats.late;
  document.getElementById('attSumLeave').textContent   = stats.leave;

  if (!students.length) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon">👨‍🏫</div>
      <div class="empty-title">No students found</div>
      <div class="empty-desc">Add students first, then mark attendance</div>
    </div>`;
    if (saveBtn) saveBtn.disabled = true;
    return;
  }

  if (saveBtn) saveBtn.disabled = false;

  container.innerHTML = students.map(s => {
    const rec   = records.find(r => r.studentId === s.id);
    const color = getAvatarColor(s.name);
    const cur   = rec ? rec.status : '';
    return `<div class="att-row ${cur ? 'marked-' + cur : ''}" id="attrow-${s.id}">
      <div class="table-avatar" style="background:${color};width:40px;height:40px;font-size:15px;flex-shrink:0">${s.avatar}</div>
      <div>
        <div class="att-name">${s.name}</div>
        <div class="att-roll">Roll: ${s.roll} · ${s.class}</div>
      </div>
      <div class="att-buttons">
        <button class="att-btn p ${cur==='present'?'active':''}" onclick="markOne('${s.id}','present')">P</button>
        <button class="att-btn a ${cur==='absent' ?'active':''}" onclick="markOne('${s.id}','absent')">A</button>
        <button class="att-btn l ${cur==='late'   ?'active':''}" onclick="markOne('${s.id}','late')">L</button>
        <button class="att-btn lv ${cur==='leave' ?'active':''}" onclick="markOne('${s.id}','leave')">LV</button>
      </div>
    </div>`;
  }).join('');
}

function markOne(studentId, status) {
  Attendance.mark(studentId, attDate, status);
  const row = document.getElementById(`attrow-${studentId}`);
  if (row) {
    row.className = `att-row marked-${status}`;
    row.querySelectorAll('.att-btn').forEach(b => b.classList.remove('active'));
    const map = { present:'p', absent:'a', late:'l', leave:'lv' };
    const btn = row.querySelector(`.att-btn.${map[status]}`);
    if (btn) btn.classList.add('active');
  }
  // Update summary
  const stats = Attendance.statsForDate(attDate);
  document.getElementById('attSumPresent').textContent = stats.present;
  document.getElementById('attSumAbsent').textContent  = stats.absent;
  document.getElementById('attSumLate').textContent    = stats.late;
  document.getElementById('attSumLeave').textContent   = stats.leave;
}

function markAllPresent() {
  const students = Students.getByClass(attClass);
  students.forEach(s => Attendance.mark(s.id, attDate, 'present'));
  renderAttList();
  Toast.success(`All ${students.length} students marked present`);
}

function clearAttendance() {
  const students = Students.getByClass(attClass);
  students.forEach(s => Attendance.remove(s.id, attDate));
  renderAttList();
  Toast.info('Attendance cleared for this date');
}

function saveAttendance() {
  Toast.success(`Attendance saved for ${DateUtil.fmt(attDate)}`);
  renderDashboard();
}

/* ── Reports Engine ── */
let reportType = 'daily';

function renderReports() {
  switchReportTab(reportType);
}

function switchReportTab(type) {
  reportType = type;
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === type);
  });
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.id === `report-${type}`);
  });

  if (type === 'daily')   renderDailyReport();
  if (type === 'weekly')  renderWeeklyReport();
  if (type === 'monthly') renderMonthlyReport();
  if (type === 'yearly')  renderYearlyReport();
}

/* Daily Report */
function renderDailyReport() {
  const date   = document.getElementById('reportDate')?.value || DateUtil.today();
  const summary = Attendance.dailySummary(date);
  const stats   = Attendance.statsForDate(date);
  const total   = Students.count();

  document.getElementById('rDailyDate').textContent = DateUtil.fmt(date);
  document.getElementById('rDailyPresent').textContent = stats.present;
  document.getElementById('rDailyAbsent').textContent  = stats.absent;
  document.getElementById('rDailyLate').textContent    = stats.late;
  document.getElementById('rDailyLeave').textContent   = stats.leave;
  document.getElementById('rDailyTotal').textContent   = total;

  const pct = total ? Math.round((stats.present / total) * 100) : 0;
  Charts.updateRing('dailyRing', pct, pct >= 75 ? '#2ed573' : pct >= 50 ? '#ffa502' : '#ff4757');

  const tbody = document.getElementById('dailyReportTable');
  if (!summary.length) {
    tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state"><div class="empty-icon">📋</div><div class="empty-title">No data for this date</div></div></td></tr>`;
    return;
  }
  tbody.innerHTML = summary.map((row, i) => `<tr>
    <td>${i + 1}</td>
    <td>
      <div class="flex items-center gap-sm">
        <div class="table-avatar" style="background:${getAvatarColor(row.student.name)};width:30px;height:30px;font-size:12px">${row.student.avatar}</div>
        ${row.student.name}
      </div>
    </td>
    <td>${row.student.roll}</td>
    <td><span class="badge badge-${row.status === 'unmarked' ? 'absent' : row.status}">${row.status}</span></td>
  </tr>`).join('');
}

/* Weekly Report */
function renderWeeklyReport() {
  const today     = DateUtil.today();
  const weekStart = DateUtil.weekStart(today);
  const weekData  = Attendance.weeklyData(weekStart);

  Charts.bar('weeklyReportChart', weekData.map(d => ({
    label: d.day.slice(0,3),
    value: d.present,
    color: '#6c63ff'
  })), { height: 160 });

  Charts.line('weeklyLineChart', [
    { label:'Present', data: weekData.map(d => d.present), color:'#2ed573' },
    { label:'Absent',  data: weekData.map(d => d.absent),  color:'#ff4757' },
    { label:'Late',    data: weekData.map(d => d.late),    color:'#ffa502' }
  ], weekData.map(d => d.day.slice(0,3)), { height: 160 });

  const tbody = document.getElementById('weeklyReportTable');
  tbody.innerHTML = weekData.map(d => `<tr>
    <td>${DateUtil.fmt(d.date)}</td>
    <td><span style="color:var(--success);font-weight:700">${d.present}</span></td>
    <td><span style="color:var(--danger);font-weight:700">${d.absent}</span></td>
    <td><span style="color:var(--warning);font-weight:700">${d.late}</span></td>
    <td><span style="color:var(--info);font-weight:700">${d.leave}</span></td>
    <td><span style="color:${d.pct>=75?'var(--success)':d.pct>=50?'var(--warning)':'var(--danger)'};font-weight:700">${d.pct}%</span></td>
  </tr>`).join('');
}

/* Monthly Report */
function renderMonthlyReport() {
  const now   = new Date();
  const year  = parseInt(document.getElementById('reportYear')?.value  || now.getFullYear());
  const month = parseInt(document.getElementById('reportMonth')?.value || now.getMonth());
  const data  = Attendance.monthlyData(year, month);

  // Calendar grid
  const calEl = document.getElementById('monthCalendar');
  const firstDay = new Date(year, month, 1).getDay();
  const today = DateUtil.today();
  let html = '';

  // Empty cells
  for (let i = 0; i < firstDay; i++) html += '<div class="att-day empty"></div>';

  data.forEach(d => {
    const stats = Attendance.statsForDate(d.date);
    let cls = 'future';
    if (d.date <= today) {
      if (stats.total === 0) cls = 'holiday';
      else if (stats.present >= stats.total * 0.75) cls = 'present';
      else if (stats.absent  >= stats.total * 0.5)  cls = 'absent';
      else cls = 'late';
    }
    if (d.date === today) cls += ' today';
    html += `<div class="att-day ${cls}" title="${DateUtil.fmt(d.date)}: P${stats.present} A${stats.absent}">${d.day}</div>`;
  });

  calEl.innerHTML = html;

  // Monthly totals chart
  const totals = data.reduce((a, d) => {
    const s = Attendance.statsForDate(d.date);
    a.present += s.present; a.absent += s.absent; a.late += s.late; a.leave += s.leave;
    return a;
  }, { present:0, absent:0, late:0, leave:0 });

  Charts.donut('monthlyDonut', [
    { label:'Present', value: totals.present, color:'#2ed573' },
    { label:'Absent',  value: totals.absent,  color:'#ff4757' },
    { label:'Late',    value: totals.late,     color:'#ffa502' },
    { label:'Leave',   value: totals.leave,    color:'#1e90ff' }
  ], 160);

  document.getElementById('mTotalPresent').textContent = totals.present;
  document.getElementById('mTotalAbsent').textContent  = totals.absent;
  document.getElementById('mTotalLate').textContent    = totals.late;
  document.getElementById('mTotalLeave').textContent   = totals.leave;
}

/* Yearly Report */
function renderYearlyReport() {
  const year = parseInt(document.getElementById('reportYearOnly')?.value || new Date().getFullYear());
  const monthlyTotals = [];

  for (let m = 0; m < 12; m++) {
    const data = Attendance.monthlyData(year, m);
    const totals = data.reduce((a, d) => {
      const s = Attendance.statsForDate(d.date);
      a.present += s.present; a.absent += s.absent;
      return a;
    }, { present:0, absent:0 });
    monthlyTotals.push({ month: DateUtil.monthName(m), ...totals });
  }

  Charts.bar('yearlyBarChart', monthlyTotals.map(m => ({
    label: m.month.slice(0,3),
    value: m.present,
    color: '#6c63ff'
  })), { height: 180 });

  Charts.line('yearlyLineChart', [
    { label:'Present', data: monthlyTotals.map(m => m.present), color:'#2ed573' },
    { label:'Absent',  data: monthlyTotals.map(m => m.absent),  color:'#ff4757' }
  ], monthlyTotals.map(m => m.month.slice(0,3)), { height: 180 });

  const tbody = document.getElementById('yearlyReportTable');
  tbody.innerHTML = monthlyTotals.map(m => {
    const total = m.present + m.absent;
    const pct   = total ? Math.round((m.present / total) * 100) : 0;
    return `<tr>
      <td>${m.month}</td>
      <td><span style="color:var(--success);font-weight:700">${m.present}</span></td>
      <td><span style="color:var(--danger);font-weight:700">${m.absent}</span></td>
      <td>
        <div style="display:flex;align-items:center;gap:8px">
          <div style="flex:1;height:6px;background:rgba(255,255,255,0.08);border-radius:99px;overflow:hidden">
            <div style="height:100%;width:${pct}%;background:${pct>=75?'var(--success)':pct>=50?'var(--warning)':'var(--danger)'};border-radius:99px"></div>
          </div>
          <span style="font-size:var(--fs-xs);font-weight:700;min-width:32px">${pct}%</span>
        </div>
      </td>
    </tr>`;
  }).join('');
}

/* Export Report as CSV */
function exportCSV(type) {
  let rows = [], filename = '';
  const today = DateUtil.today();

  if (type === 'daily') {
    const date = document.getElementById('reportDate')?.value || today;
    const summary = Attendance.dailySummary(date);
    rows = [['#','Name','Roll','Class','Status']];
    summary.forEach((r, i) => rows.push([i+1, r.student.name, r.student.roll, r.student.class, r.status]));
    filename = `attendance-daily-${date}.csv`;
  } else if (type === 'monthly') {
    const year  = document.getElementById('reportYear')?.value  || new Date().getFullYear();
    const month = document.getElementById('reportMonth')?.value || new Date().getMonth();
    const data  = Attendance.monthlyData(year, parseInt(month));
    rows = [['Date','Present','Absent','Late','Leave']];
    data.forEach(d => {
      const s = Attendance.statsForDate(d.date);
      rows.push([d.date, s.present, s.absent, s.late, s.leave]);
    });
    filename = `attendance-${year}-${String(parseInt(month)+1).padStart(2,'0')}.csv`;
  }

  const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
  Toast.success('Report exported as CSV');
}

function printReport() {
  window.print();
}

/* ============================================================
   PART 10 — SETTINGS, CLASSES & APP BOOTSTRAP
   ============================================================ */

/* ── Settings Page ── */
function renderSettings() {
  const s = Settings.get();
  document.getElementById('setSchoolName').value  = s.schoolName;
  document.getElementById('setClassName').value   = s.className;
  document.getElementById('setTeacherName').value = s.teacherName;

  // Work days checkboxes
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const wdEl = document.getElementById('workDaysWrap');
  wdEl.innerHTML = days.map((d, i) => `
    <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:var(--fs-sm);color:var(--text-secondary)">
      <input type="checkbox" value="${i}" ${s.workDays.includes(i)?'checked':''}
        style="accent-color:var(--primary);width:16px;height:16px;cursor:pointer">
      ${d}
    </label>`).join('');

  renderClassList();
}

function saveSettings() {
  const workDays = [...document.querySelectorAll('#workDaysWrap input:checked')].map(i => parseInt(i.value));
  Settings.set({
    schoolName:  document.getElementById('setSchoolName').value.trim(),
    className:   document.getElementById('setClassName').value.trim(),
    teacherName: document.getElementById('setTeacherName').value.trim(),
    workDays
  });
  Toast.success('Settings saved');
  updateSidebarInfo();
}

function updateSidebarInfo() {
  const s = Settings.get();
  const el = document.getElementById('sidebarSchoolName');
  if (el) el.textContent = s.schoolName;
}

/* ── Class Manager ── */
function renderClassList() {
  const list = Classes.getAll();
  const el   = document.getElementById('classList');
  if (!el) return;

  if (!list.length) {
    el.innerHTML = `<div style="color:var(--text-muted);font-size:var(--fs-sm);padding:var(--gap-md)">No classes yet. Add one above.</div>`;
    return;
  }

  el.innerHTML = list.map(c => `
    <div class="flex items-center justify-between" style="padding:10px var(--gap-md);background:var(--bg-card2);border:1px solid var(--glass-border)">
      <div>
        <div style="font-weight:600;font-size:var(--fs-sm)">${c.name}</div>
        <div style="font-size:var(--fs-xs);color:var(--text-muted)">${Students.getByClass(c.name).length} students</div>
      </div>
      <button class="btn btn-danger btn-sm" onclick="deleteClass('${c.id}')">Remove</button>
    </div>`).join('');
}

function addClass() {
  const input = document.getElementById('newClassName');
  const name  = input.value.trim();
  if (!name) { Toast.error('Enter a class name'); return; }
  if (Classes.getAll().find(c => c.name.toLowerCase() === name.toLowerCase())) {
    Toast.error('Class already exists'); return;
  }
  Classes.add(name);
  input.value = '';
  renderClassList();
  Toast.success(`Class "${name}" added`);
}

async function deleteClass(id) {
  const cls = Classes.getAll().find(c => c.id === id);
  if (!cls) return;
  const count = Students.getByClass(cls.name).length;
  const msg   = count
    ? `Delete "${cls.name}"? ${count} student(s) will be moved to "General".`
    : `Delete class "${cls.name}"?`;
  const ok = await Confirm.show(msg, '🗑️ Delete Class');
  if (!ok) return;

  // Move students to General
  Students.getByClass(cls.name).forEach(s => Students.update(s.id, { class: 'General' }));
  Classes.remove(id);
  renderClassList();
  Toast.success(`Class removed`);
}

/* ── Data Management ── */
async function clearAllData() {
  const ok = await Confirm.show(
    'This will permanently delete ALL students, attendance records, and settings. This cannot be undone.',
    '⚠️ Clear All Data'
  );
  if (!ok) return;
  DB.clear();
  Toast.warning('All data cleared');
  setTimeout(() => location.reload(), 1200);
}

function exportAllData() {
  const data = {
    students:   Students.getAll(),
    attendance: Attendance.getAll(),
    classes:    Classes.getAll(),
    settings:   Settings.get(),
    exportedAt: DateUtil.now()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `attendance-backup-${DateUtil.today()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  Toast.success('Data exported as JSON backup');
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = JSON.parse(e.target.result);
      const ok = await Confirm.show('Import will merge with existing data. Continue?', '📥 Import Data');
      if (!ok) return;
      if (data.students)   DB.set(KEYS.STUDENTS,   data.students);
      if (data.attendance) DB.set(KEYS.ATTENDANCE,  data.attendance);
      if (data.classes)    DB.set(KEYS.CLASSES,     data.classes);
      if (data.settings)   DB.set(KEYS.SETTINGS,    data.settings);
      Toast.success('Data imported successfully');
      setTimeout(() => location.reload(), 1200);
    } catch {
      Toast.error('Invalid backup file');
    }
  };
  reader.readAsText(file);
}

/* ── Seed Demo Data ── */
function seedDemoData() {
  if (localStorage.getItem('att_seeded_once')) return; // Don't re-seed after clear
  if (Students.count() > 0) return; // Don't seed if data exists

  // Add classes
  ['Class A', 'Class B', 'Class C'].forEach(c => Classes.add(c));

  const names = [
    ['Ahmed Khan','001','Class A','Male'],
    ['Sara Ali','002','Class A','Female'],
    ['Bilal Hassan','003','Class A','Male'],
    ['Fatima Malik','004','Class B','Female'],
    ['Usman Raza','005','Class B','Male'],
    ['Ayesha Siddiqui','006','Class B','Female'],
    ['Hamza Sheikh','007','Class C','Male'],
    ['Zainab Qureshi','008','Class C','Female'],
    ['Omar Farooq','009','Class C','Male'],
    ['Nadia Hussain','010','Class A','Female']
  ];

  const students = names.map(([name, roll, cls, gender]) =>
    Students.add({ name, roll, class: cls, gender, joinDate: '2024-01-15' })
  );

  // Seed last 30 days of attendance
  const statuses = ['present','present','present','present','absent','late','leave'];
  for (let d = 29; d >= 0; d--) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    const iso = date.toISOString().slice(0, 10);
    if ([0, 6].includes(date.getDay())) continue; // Skip weekends
    students.forEach(s => {
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      Attendance.mark(s.id, iso, status);
    });
  }

  localStorage.setItem('att_seeded_once', '1');
}

/* ── App Init ── */
function initApp() {
  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('SW registered'))
      .catch(e => console.warn('SW failed:', e));
  }

  // Init toast
  Toast.init();

  // Seed demo data on first run
  seedDemoData();

  // Update sidebar info
  updateSidebarInfo();

  // Live clock
  function updateClock() {
    const now = new Date();
    const el  = document.getElementById('liveClock');
    if (el) el.textContent = now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
    const dateEl = document.getElementById('topbarDate');
    if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' });
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Register pages
  Router.register('dashboard', renderDashboard);
  Router.register('students',  () => renderStudents());
  Router.register('attendance',renderAttendance);
  Router.register('reports',   renderReports);
  Router.register('settings',  renderSettings);

  // Sidebar nav clicks
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', () => Router.go(item.dataset.page));
  });

  // Mobile menu toggle
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('active');
  });

  document.getElementById('sidebarOverlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('active');
  });

  // Modal close on backdrop click
  document.querySelectorAll('.modal-backdrop').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m) Modal.closeAll(); });
  });

  // Attendance date picker
  document.getElementById('attDatePicker').addEventListener('change', e => {
    attDate = e.target.value;
    renderAttList();
    document.getElementById('attDateLabel').textContent = DateUtil.fmt(attDate);
  });

  // Attendance class filter
  document.getElementById('attClassFilter').addEventListener('change', e => {
    attClass = e.target.value;
    renderAttList();
  });

  // Student search
  document.getElementById('studentSearch').addEventListener('input', e => {
    renderStudents(e.target.value);
  });

  // Report date
  document.getElementById('reportDate')?.addEventListener('change', renderDailyReport);
  document.getElementById('reportYear')?.addEventListener('change', renderMonthlyReport);
  document.getElementById('reportMonth')?.addEventListener('change', renderMonthlyReport);
  document.getElementById('reportYearOnly')?.addEventListener('change', renderYearlyReport);

  // Confirm modal buttons
  document.getElementById('confirmYes').addEventListener('click', () => Confirm.yes());
  document.getElementById('confirmNo').addEventListener('click',  () => Confirm.no());

  // Populate year dropdowns
  const curYear = new Date().getFullYear();
  ['reportYear','reportYearOnly'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    for (let y = curYear; y >= curYear - 5; y--) {
      el.innerHTML += `<option value="${y}" ${y === curYear ? 'selected' : ''}>${y}</option>`;
    }
  });

  // Populate month dropdown
  const monthEl = document.getElementById('reportMonth');
  if (monthEl) {
    ['January','February','March','April','May','June','July','August','September','October','November','December']
      .forEach((m, i) => {
        monthEl.innerHTML += `<option value="${i}" ${i === new Date().getMonth() ? 'selected' : ''}>${m}</option>`;
      });
  }

  // Navigate to dashboard
  Router.go('dashboard');

  // PWA install prompt
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    const installBtn = document.getElementById('installBtn');
    if (installBtn) {
      installBtn.style.display = 'flex';
      installBtn.addEventListener('click', () => {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(() => {
          deferredPrompt = null;
          installBtn.style.display = 'none';
        });
      });
    }
  });
}

// Boot
document.addEventListener('DOMContentLoaded', initApp);

# 🎓 Student Attendance System

A fully offline, installable **Progressive Web App (PWA)** for managing student attendance — built with pure HTML, CSS, and JavaScript. No server, no database, no internet required.

---

## 👨‍💻 Developer

| | |
|---|---|
| **Name** | Abid Mehmood |
| **Role** | Web Designer & Ethical Hacker |
| **Contact** | 📞 0302-9382306 |

---

## 📱 Features

### ✅ Attendance Management
- Mark students as **Present**, **Absent**, **Late**, or **Leave** with one tap
- Mark all students present in one click
- Filter attendance by class and date
- Sticky action bar for quick save on mobile

### 👨‍🎓 Student Management
- Add, edit, view, and delete students
- Fields: Name, Roll No., Class, Gender, Phone, Email, Address, Join Date
- Duplicate roll number detection per class
- Per-student attendance percentage with color-coded progress bar

### 📊 Reports & Analytics
- **Daily Report** — attendance ring chart + student status table
- **Weekly Report** — bar chart + trend line (Present / Absent / Late)
- **Monthly Report** — calendar heatmap + donut chart + totals
- **Yearly Report** — month-by-month bar & line charts + breakdown table
- Export reports as **CSV**
- Print any report

### ⚙️ Settings
- School / Institute name
- Teacher / Admin name
- Default class name
- Working days selector (Sun–Sat)
- Class Manager — add and remove classes
- Export full backup as **JSON**
- Import backup from JSON file
- Storage info (students, records, classes count)
- **Clear All Data** — wipes everything cleanly

### 📲 PWA — Installable App
- Works fully **offline** (Service Worker cached)
- Installable on Android home screen like a native app
- Custom app icon (`icons/logo.png`)
- Standalone display mode (no browser chrome)

---

## 🗂️ Project Structure

```
Attendence system/
├── index.html        # Main HTML — all pages, modals, layout
├── style.css         # White theme, zero border-radius, fully responsive
├── app.js            # All logic — storage, routing, charts, attendance
├── manifest.json     # PWA manifest — name, icons, theme
├── sw.js             # Service Worker — offline caching
├── README.md         # This file
└── icons/
    ├── logo.png      # App logo — used in header, sidebar, footer, favicon
    ├── icon-192.png  # Legacy PWA icon
    └── icon-512.png  # Legacy PWA icon
```

---

## 🚀 How to Run

### Option 1 — Open directly in browser
Just open `index.html` in any modern browser (Chrome, Edge, Firefox).

### Option 2 — Local server (recommended for PWA features)
```bash
# Python
python -m http.server 8000

# Node.js (npx)
npx serve .
```
Then open `http://localhost:8000` in Chrome.

### Option 3 — Install as Android App
1. Open the app in **Chrome on Android**
2. Tap the **⋮ menu → Add to Home Screen**
3. Or tap the **📲 Install App** button in the sidebar when it appears

---

## 🛠️ Tech Stack

| Technology | Usage |
|---|---|
| HTML5 | Structure & semantic markup |
| CSS3 | White theme, responsive layout, animations |
| Vanilla JavaScript | All logic, no frameworks |
| localStorage | All data storage (offline) |
| SVG | Charts — bar, line, donut, progress ring |
| Service Worker | Offline caching (PWA) |
| Web App Manifest | Installable PWA |

---

## 📐 Responsive Breakpoints

| Breakpoint | Target |
|---|---|
| `> 1024px` | Desktop / large tablet |
| `≤ 1024px` | Tablet — 2-col stats, narrower sidebar |
| `≤ 768px` | Mobile — sidebar drawer, hamburger menu |
| `≤ 480px` | Small Android (Galaxy A, Redmi, etc.) |
| `≤ 360px` | Very small Android phones |
| Landscape | Adjusted modal height, 4-col stats |

---

## 💾 Data Storage

All data is stored in **localStorage** under these keys:

| Key | Contents |
|---|---|
| `att_students` | Array of student objects |
| `att_records` | Array of attendance records |
| `att_settings` | School settings object |
| `att_classes` | Array of class objects |
| `att_seeded_once` | Flag to prevent demo data re-seeding |

> **Note:** Data is stored only on the device. Use **Export Backup** in Settings to save a copy before clearing browser data.

---

## 🔐 Data Safety

- **Export JSON** — backs up all students, attendance, classes, and settings
- **Import JSON** — restores from a backup file
- **Clear All Data** — permanently deletes everything from localStorage
- After clearing, the app starts completely blank (no auto re-seed of demo data)

---

## 🖨️ Print Support

Any report page can be printed via the **🖨️ Print** button. The sidebar, topbar, buttons, and attendance controls are automatically hidden in print view for a clean output.

---

## 📋 Attendance Status Legend

| Code | Status | Color |
|---|---|---|
| **P** | Present | 🟢 Green |
| **A** | Absent | 🔴 Red |
| **L** | Late | 🟠 Orange |
| **LV** | Leave | 🔵 Blue |

---

## 🐛 Known Fixes Applied

- **Clear All Data** was re-seeding demo data on reload — fixed by `att_seeded_once` flag
- Attendance action bar buttons were overflowing on small screens — fixed with `flex:1` layout
- Modal was not sliding up correctly on Android — fixed with `translateY(100%)` bottom-sheet animation
- Buttons were forced `width:100%` globally on mobile — fixed to only apply in action bar context

---

## 📄 License

This project is built and maintained by **Abid Mehmood**.  
Free to use for educational and personal purposes.

---

*Student Attendance System — Version 1.0 · Offline PWA · Local Storage*

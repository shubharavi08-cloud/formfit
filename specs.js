// Document photo specifications. Rechecked 5 Dec 2026 (travel.state.gov, gov.uk, canada.ca, passports.gov.au). Checked 28 Nov 2026 against official notices or
// widely agreed exam-portal guides. "kind": photo | sign | thumb | decl.
// Sizes: out = [w,h] pixels. head = [min,max] crown-to-chin as a share of photo height.
// eye = [min,max] eye line height from the BOTTOM as a share of height (US style).
// kb = [min,max] file size. bg = background colour. stamp = name + date strip allowed/required.
export const GROUPS = [
  { id: 'passport', name: 'Passports & visas', paid: true },
  { id: 'india-exam', name: 'Indian exams & forms', paid: false },
];

const ICAO = { head: [0.711, 0.8], bg: '#f2f2f2' }; // 35x45 mm, 32-36 mm head

export const SPECS = [
  // ---------- Passports & visas (paid) ----------
  { id: 'us-passport', group: 'passport', country: 'United States', name: 'US passport photo', mm: [51, 51], out: [1200, 1200], dpi: 600, head: [0.5, 0.69], eye: [0.56, 0.69], kb: [54, 10000], bg: '#ffffff', print: true },
  { id: 'us-visa', group: 'passport', country: 'United States', name: 'US visa photo (DS-160)', mm: [51, 51], out: [600, 600], dpi: 300, head: [0.5, 0.69], eye: [0.56, 0.69], kb: [0, 240], bg: '#ffffff', print: true },
  { id: 'dv-lottery', group: 'passport', country: 'United States', name: 'Green card lottery (DV) photo', mm: [51, 51], out: [600, 600], dpi: 300, head: [0.5, 0.69], eye: [0.56, 0.69], kb: [0, 240], bg: '#ffffff', print: false },
  { id: 'schengen-visa', group: 'passport', country: 'Schengen area', name: 'Schengen visa photo', mm: [35, 45], out: [827, 1063], dpi: 600, ...ICAO, kb: [0, 2000], print: true },
  { id: 'uk-passport', group: 'passport', country: 'United Kingdom', name: 'UK passport photo', mm: [35, 45], out: [900, 1200], dpi: 600, head: [0.644, 0.756], bg: '#eeeeee', kb: [50, 10000], print: true },

  // Canada and Australia removed 5 Dec 2026: Canada requires photos taken by a commercial photographer
  // with studio name/address/date on the back; Australia requires professionally printed dye-sublimation prints
  // and advises against online photo services. A home-made photo cannot meet those rules.

  // ---------- Indian exams & forms (free) ----------
  { id: 'ibps-photo', group: 'india-exam', exam: 'IBPS / SBI / RBI bank exams', name: 'Bank exam photo', out: [200, 230], dpi: 200, head: [0.6, 0.75], kb: [20, 50], bg: '#ffffff' },
  { id: 'ibps-sign', group: 'india-exam', exam: 'IBPS / SBI / RBI bank exams', kind: 'sign', name: 'Bank exam signature', out: [140, 60], dpi: 200, kb: [10, 20] },
  { id: 'ibps-thumb', group: 'india-exam', exam: 'IBPS / SBI / RBI bank exams', kind: 'thumb', name: 'Left thumb impression', out: [240, 240], dpi: 200, kb: [20, 50] },
  { id: 'ibps-decl', group: 'india-exam', exam: 'IBPS / SBI / RBI bank exams', kind: 'decl', name: 'Handwritten declaration', out: [800, 400], dpi: 200, kb: [50, 100] },
  { id: 'upsc-photo', group: 'india-exam', exam: 'UPSC (OTR, CSE, NDA, CDS)', name: 'UPSC photo', out: [500, 500], dpi: 200, head: [0.62, 0.75], kb: [20, 200], bg: '#ffffff', stamp: 'required' },
  { id: 'upsc-sign', group: 'india-exam', exam: 'UPSC (OTR, CSE, NDA, CDS)', kind: 'sign', name: 'UPSC signature', out: [350, 150], dpi: 200, kb: [20, 100] },
  { id: 'neet-photo', group: 'india-exam', exam: 'NEET UG (NTA)', name: 'NEET passport-size photo', out: [413, 531], dpi: 150, head: [0.6, 0.75], kb: [10, 200], bg: '#ffffff' },
  { id: 'neet-postcard', group: 'india-exam', exam: 'NEET UG (NTA)', name: 'NEET postcard photo (4×6 in)', out: [600, 900], dpi: 150, head: [0.35, 0.45], kb: [10, 200], bg: '#ffffff', stamp: 'required' },
  { id: 'neet-sign', group: 'india-exam', exam: 'NEET UG (NTA)', kind: 'sign', name: 'NEET signature', out: [300, 120], dpi: 150, kb: [4, 30] },
  { id: 'jee-photo', group: 'india-exam', exam: 'JEE Main (NTA)', name: 'JEE Main photo', out: [413, 531], dpi: 150, head: [0.6, 0.75], kb: [10, 200], bg: '#ffffff', stamp: 'optional' },
  { id: 'jee-sign', group: 'india-exam', exam: 'JEE Main (NTA)', kind: 'sign', name: 'JEE Main signature', out: [350, 150], dpi: 150, kb: [10, 100] },
  { id: 'gate-photo', group: 'india-exam', exam: 'GATE', name: 'GATE photo', out: [480, 640], dpi: 200, head: [0.6, 0.75], kb: [50, 200], bg: '#ffffff' },
  { id: 'gate-sign', group: 'india-exam', exam: 'GATE', kind: 'sign', name: 'GATE signature', out: [560, 160], dpi: 200, kb: [50, 150] },
  { id: 'ssc-sign', group: 'india-exam', exam: 'SSC (CGL, CHSL, GD, MTS)', kind: 'sign', name: 'SSC signature (photo is taken live)', out: [236, 79], dpi: 100, kb: [10, 20] },
  { id: 'pan-uti-photo', group: 'india-exam', exam: 'PAN card', name: 'PAN photo (UTIITSL)', out: [213, 213], dpi: 300, head: [0.6, 0.75], kb: [0, 30], bg: '#ffffff' },
  { id: 'pan-nsdl-photo', group: 'india-exam', exam: 'PAN card', name: 'PAN photo (Protean / NSDL)', out: [197, 276], dpi: 200, head: [0.66, 0.78], kb: [0, 50], bg: '#ffffff' },
  { id: 'pan-sign', group: 'india-exam', exam: 'PAN card', kind: 'sign', name: 'PAN signature', out: [400, 200], dpi: 300, kb: [0, 30] },
];

// Old page links to removed documents fall back to a still-offered one, so no page breaks.
const MOVED = { 'canada-passport': 'us-visa', 'australia-passport': 'dv-lottery' };
export const byId = id => SPECS.find(s => s.id === id) || (MOVED[id] ? SPECS.find(s => s.id === MOVED[id]) : undefined);

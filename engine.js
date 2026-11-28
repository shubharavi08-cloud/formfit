// Document photo engine. Runs fully in the browser: MediaPipe face landmarks +
// selfie segmentation (Apache-2.0). Nothing is uploaded.
import { FilesetResolver, FaceLandmarker, ImageSegmenter } from './vendor/vision_bundle.mjs';

let FL = null, SEG = null;
export async function loadModels(onProgress = () => {}) {
  if (FL) return;
  onProgress('Loading the photo engine…');
  const files = await FilesetResolver.forVisionTasks(new URL('./vendor/wasm', import.meta.url).href);
  const buf = async name => { // real file on the live site; base64 text copy for previews
    let r = await fetch(new URL('./models/' + name, import.meta.url)).catch(() => null);
    if (r && r.ok && !(r.headers.get('content-type') || '').includes('text/html')) return new Uint8Array(await r.arrayBuffer());
    r = await fetch(new URL('./models/' + name + '.b64.txt', import.meta.url));
    const t = atob((await r.text()).trim()), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u;
  };
  const [fBuf, sBuf] = await Promise.all([buf('face_landmarker.task'), buf('selfie_segmenter.tflite')]);
  const mk = async del => {
    const fl = await FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: fBuf, delegate: del },
      runningMode: 'IMAGE', numFaces: 2, outputFaceBlendshapes: true });
    const seg = await ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: sBuf, delegate: del },
      runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
    return [fl, seg];
  };
  try { [FL, SEG] = await mk('GPU'); } catch (e) { [FL, SEG] = await mk('CPU'); }
  onProgress('Ready');
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Load a File/Blob into a canvas, honouring phone rotation, capped at 2400 px.
export async function loadImage(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = canvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

// ---------- analysis ----------
export function analyse(src) {
  const W = src.width, H = src.height;
  const fr = FL.detect(src);
  if (!fr.faceLandmarks.length) return { ok: false, problems: ['No face found. Face the camera in good light.'] };
  const L = fr.faceLandmarks[0].map(p => ({ x: p.x * W, y: p.y * H }));
  const bs = {}; (fr.faceBlendshapes[0]?.categories || []).forEach(c => bs[c.categoryName] = c.score);
  const eyeL = L[468] || L[33], eyeR = L[473] || L[263];
  const eye = { x: (eyeL.x + eyeR.x) / 2, y: (eyeL.y + eyeR.y) / 2 };
  const roll = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x);
  const chin = L[152], top = L[10];
  const faceW = Math.hypot(L[454].x - L[234].x, L[454].y - L[234].y);
  // yaw: nose tip offset from the cheek mid-point, relative to face width
  const yaw = ((L[1].x - (L[234].x + L[454].x) / 2)) / faceW;

  // person mask
  const sr = SEG.segment(src);
  const m = sr.confidenceMasks[0]; const mw = m.width, mh = m.height; const mask = m.getAsFloat32Array().slice();
  sr.confidenceMasks.forEach(x => x.close && x.close());

  // crown: rotate into the level frame (around eye centre) and scan a column band above the forehead
  const cos = Math.cos(-roll), sin = Math.sin(-roll);
  const toLevel = p => ({ x: eye.x + (p.x - eye.x) * cos - (p.y - eye.y) * sin, y: eye.y + (p.x - eye.x) * sin + (p.y - eye.y) * cos });
  const chinL = toLevel(chin), topL = toLevel(top);
  const at = (x, y) => { const mx = Math.round(x / W * (mw - 1)), my = Math.round(y / H * (mh - 1)); return (mx < 0 || my < 0 || mx >= mw || my >= mh) ? 0 : mask[my * mw + mx]; };
  let crownY = null; const band = faceW * 0.22;
  for (let yy = topL.y; yy > topL.y - faceW * 1.2; yy -= 1) {
    let hits = 0, n = 0;
    for (let dx = -band; dx <= band; dx += band / 4) {
      // map level-frame point back to image frame
      const lx = eye.x + dx, ly = yy;
      const ix = eye.x + (lx - eye.x) * Math.cos(roll) - (ly - eye.y) * Math.sin(roll);
      const iy = eye.y + (lx - eye.x) * Math.sin(roll) + (ly - eye.y) * Math.cos(roll);
      n++; if (at(ix, iy) > 0.5) hits++;
    }
    if (hits / n >= 0.3) crownY = yy; else if (crownY !== null && topL.y - yy > faceW * 0.05) break;
  }
  const crownFallback = topL.y - (chinL.y - topL.y) * 0.22;
  if (crownY === null || crownY > topL.y) crownY = crownFallback;
  const headH = chinL.y - crownY;

  // lighting balance: mean luminance of left vs right cheek
  const ctx = src.getContext('2d');
  const lum = p => { const d = ctx.getImageData(Math.max(0, p.x - 6) | 0, Math.max(0, p.y - 6) | 0, 12, 12).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; return s / (d.length / 4); };
  const lc = lum(L[205]), rc = lum(L[425]);
  const light = Math.abs(lc - rc) / Math.max(1, (lc + rc) / 2);
  const bright = (lc + rc) / 2;

  const problems = [], warnings = [];
  if (fr.faceLandmarks.length > 1) problems.push('More than one face is in the picture. Only you should be in it.');
  if ((bs.eyeBlinkLeft || 0) > 0.55 || (bs.eyeBlinkRight || 0) > 0.55) problems.push('Your eyes look closed. Keep them open.');
  if ((bs.jawOpen || 0) > 0.25) problems.push('Close your mouth (neutral face, no smile with teeth).');
  if (Math.abs(yaw) > 0.09) problems.push('Turn to face the camera straight on.');
  if (Math.abs(roll) > 0.35) problems.push('Hold your head level.');
  if (light > 0.28) warnings.push('One side of your face is darker. Face a window or lamp so the light is even.');
  if (bright < 70) warnings.push('The photo is dark. Take it in brighter light.');
  if ((bs.mouthSmileLeft || 0) > 0.6 && (bs.mouthSmileRight || 0) > 0.6) warnings.push('Keep a neutral face. A big smile can get a photo rejected.');
  return { ok: problems.length === 0, problems, warnings, W, H, eye, roll, chinL, crownY, headH, faceW, mask, mw, mh, src };
}

// ---------- composition ----------
function maskCanvas(a) {
  // person mask as alpha, upscaled with smoothing and a slight edge feather
  const mc = canvas(a.mw, a.mh), x = mc.getContext('2d'), id = x.createImageData(a.mw, a.mh);
  for (let i = 0; i < a.mask.length; i++) { const v = Math.min(1, Math.max(0, (a.mask[i] - 0.35) / 0.4)); id.data[i * 4 + 3] = v * 255; }
  x.putImageData(id, 0, 0);
  const big = canvas(a.W, a.H), bx = big.getContext('2d');
  bx.imageSmoothingQuality = 'high'; bx.filter = 'blur(1.2px)'; bx.drawImage(mc, 0, 0, a.W, a.H);
  return big;
}

export function compose(a, spec, opt = {}) {
  const [ow, oh] = spec.out;
  const stampH = opt.stamp ? Math.round(oh * 0.13) : 0;
  const ph = oh - stampH; // picture area height
  const ratio = opt.headRatio ?? (spec.head[0] + spec.head[1]) / 2;
  const s = ratio * ph / a.headH; // scale image px -> output px
  // vertical placement: eye line rule if given, else crown margin
  let eyeOutY;
  if (spec.eye) eyeOutY = ph - ph * (spec.eye[0] + spec.eye[1]) / 2;
  const crownOutY = spec.eye ? null : Math.max(ph * 0.04, (ph - ratio * ph) * 0.42);
  const out = canvas(ow, oh), o = out.getContext('2d');
  o.fillStyle = spec.bg || '#ffffff'; o.fillRect(0, 0, ow, oh);

  // person layer: source pixels masked by the person mask
  const person = canvas(a.W, a.H), p = person.getContext('2d');
  p.drawImage(a.src, 0, 0);
  p.globalCompositeOperation = 'destination-in'; p.drawImage(maskCanvas(a), 0, 0);

  // transform: level the eyes, scale, put eye centre at (ow/2, target)
  const ty = spec.eye ? eyeOutY : crownOutY + (a.eye.y - a.crownY) * s;
  o.save(); o.translate(ow / 2, ty); o.rotate(-a.roll); o.scale(s, s); o.translate(-a.eye.x, -a.eye.y);
  o.imageSmoothingQuality = 'high'; o.drawImage(person, 0, 0); o.restore();

  if (stampH) {
    o.fillStyle = '#ffffff'; o.fillRect(0, ph, ow, stampH);
    o.fillStyle = '#000000'; o.textAlign = 'center'; o.textBaseline = 'middle';
    const fs = Math.round(stampH * 0.34); o.font = `600 ${fs}px Arial, sans-serif`;
    o.fillText((opt.stamp.name || '').toUpperCase(), ow / 2, ph + stampH * 0.32, ow * 0.94);
    o.font = `${Math.round(fs * 0.9)}px Arial, sans-serif`;
    o.fillText(opt.stamp.date || '', ow / 2, ph + stampH * 0.72, ow * 0.94);
  }
  // report what we produced
  const headPx = a.headH * s, eyeFromBottom = (ph - ty) / ph;
  const check = [];
  check.push({ ok: headPx / ph >= spec.head[0] - 1e-6 && headPx / ph <= spec.head[1] + 1e-6, text: `Head size ${Math.round(headPx / ph * 100)}% of height (rule ${Math.round(spec.head[0] * 100)}–${Math.round(spec.head[1] * 100)}%)` });
  if (spec.eye) check.push({ ok: eyeFromBottom >= spec.eye[0] - 0.005 && eyeFromBottom <= spec.eye[1] + 0.005, text: `Eye line ${Math.round(eyeFromBottom * 100)}% from bottom (rule ${Math.round(spec.eye[0] * 100)}–${Math.round(spec.eye[1] * 100)}%)` });
  // crown inside frame
  const crownOut = ty - (a.eye.y - a.crownY) * s;
  check.push({ ok: crownOut > 2, text: crownOut > 2 ? 'Top of head inside the photo' : 'Top of head is cut off' });
  const upscale = s > 1.6;
  check.push({ ok: !upscale, text: upscale ? 'Your original is too small for this size; use a sharper photo' : 'Sharp enough for this size' });
  return { canvas: out, check };
}

// ---------- signature / thumb / declaration cleaner ----------
export function cleanScan(src, spec) {
  const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  // local background estimate (box blur via integral image) -> remove paper shadows
  const r = Math.max(8, Math.round(Math.min(W, H) / 20)), I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += g[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
  const ink = new Float32Array(W * H); let minx = W, miny = H, maxx = 0, maxy = 0;
  const keepColour = spec.kind === 'thumb';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(W, x + r + 1), y1 = Math.min(H, y + r + 1);
    const bg = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    const v = Math.min(1, Math.max(0, (bg - g[y * W + x] - 12) / 50)); // 0 paper .. 1 ink
    ink[y * W + x] = v;
    if (v > 0.5) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
  }
  if (maxx <= minx) return null;
  const pad = Math.round(Math.max(maxx - minx, maxy - miny) * 0.06);
  minx = Math.max(0, minx - pad); miny = Math.max(0, miny - pad); maxx = Math.min(W - 1, maxx + pad); maxy = Math.min(H - 1, maxy + pad);
  const cw = maxx - minx + 1, ch = maxy - miny + 1, crop = canvas(cw, ch), cx = crop.getContext('2d'), id = cx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (y + miny) * W + (x + minx), v = ink[i], o = (y * cw + x) * 4;
    if (keepColour) { for (let k = 0; k < 3; k++) id.data[o + k] = 255 - v * (255 - d[i * 4 + k]); }
    else { const c = Math.round(255 * (1 - v)); id.data[o] = id.data[o + 1] = id.data[o + 2] = c; }
    id.data[o + 3] = 255;
  }
  cx.putImageData(id, 0, 0);
  const [ow, oh] = spec.out, out = canvas(ow, oh), o = out.getContext('2d');
  o.fillStyle = '#fff'; o.fillRect(0, 0, ow, oh);
  const k = Math.min(ow * 0.92 / cw, oh * 0.86 / ch);
  o.imageSmoothingQuality = 'high'; o.drawImage(crop, (ow - cw * k) / 2, (oh - ch * k) / 2, cw * k, ch * k);
  return { canvas: out, check: [{ ok: true, text: 'Paper shadows removed and cropped to your ink' }] };
}

// ---------- export to an exact file-size window ----------
function setDpi(buf, dpi) {
  const b = new Uint8Array(buf);
  if (b[2] === 0xff && b[3] === 0xe0 && b[6] === 0x4a && b[7] === 0x46) { // JFIF APP0
    b[13] = 1; b[14] = dpi >> 8; b[15] = dpi & 255; b[16] = dpi >> 8; b[17] = dpi & 255;
  }
  return b;
}
// Grow a JPEG to a minimum size with comment segments (image unchanged).
function padJpeg(b, want) {
  const parts = [b.slice(0, 2)]; let need = want - b.length;
  while (need > 0) { const n = Math.min(65533, Math.max(1, need - 4)); const seg = new Uint8Array(n + 4); seg[0] = 0xff; seg[1] = 0xfe; seg[2] = (n + 2) >> 8; seg[3] = (n + 2) & 255; seg.fill(0x20, 4); parts.push(seg); need -= n + 4; }
  parts.push(b.slice(2)); const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const toJpeg = (c, q) => new Promise(r => c.toBlob(b => r(b), 'image/jpeg', q));

export async function exportJpeg(c, spec) {
  const [minKB, maxKB] = spec.kb, lo = minKB * 1024, hi = maxKB * 1024;
  const target = maxKB ? Math.min(hi * 0.9, Math.max(lo * 1.15, (lo + hi) / 2)) : Infinity;
  let best = null, a = 0.3, b = 0.98;
  let blob = await toJpeg(c, b);
  if (blob.size <= hi || !maxKB) best = blob;
  if (!best || best.size > target) {
    for (let i = 0; i < 9; i++) {
      const q = (a + b) / 2; blob = await toJpeg(c, q);
      if (blob.size > target) b = q; else { a = q; best = blob; }
    }
    if (!best) { // still too big at q=0.3: shrink quality further
      for (const q of [0.2, 0.12, 0.06]) { blob = await toJpeg(c, q); if (blob.size <= hi) { best = blob; break; } }
    }
  }
  let bytes = setDpi(await best.arrayBuffer(), spec.dpi || 300);
  if (bytes.length < lo) bytes = padJpeg(bytes, lo + 1024 + Math.min(4096, (hi - lo) * 0.1 || 0)); // portals check size only
  const out = new Blob([bytes], { type: 'image/jpeg' });
  return { blob: out, kb: out.size / 1024, inRange: out.size >= lo && (!maxKB || out.size <= hi) };
}

// ---------- 4x6 inch print sheet (300 dpi) ----------
export function printSheet(photo, spec) {
  const S = canvas(1800, 1200), x = S.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1800, 1200);
  const pw = Math.round(spec.mm[0] / 25.4 * 300), ph = Math.round(spec.mm[1] / 25.4 * 300), gap = 24;
  const cols = Math.floor((1800 - gap) / (pw + gap)), rows = Math.floor((1200 - gap) / (ph + gap));
  const ox = (1800 - cols * pw - (cols - 1) * gap) / 2, oy = (1200 - rows * ph - (rows - 1) * gap) / 2;
  x.imageSmoothingQuality = 'high'; x.strokeStyle = '#bbb'; x.lineWidth = 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const X = ox + c * (pw + gap), Y = oy + r * (ph + gap); x.drawImage(photo, X, Y, pw, ph); x.strokeRect(X - .5, Y - .5, pw + 1, ph + 1);
  }
  return { canvas: S, count: rows * cols };
}

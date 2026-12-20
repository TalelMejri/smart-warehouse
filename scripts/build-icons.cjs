/**
 * LOGISPARK brand assets: draws the logo (box with QR label + sparkle, Derbigum orange) as SVG and renders
 * every app icon (Android, iOS, maskable, Windows, favicon) at the size of the existing file.
 * Run: node scripts/build-icons.cjs   (needs the Playwright Chromium: npx playwright install chromium)
 */
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright')

const ROOT = path.join(__dirname, '..')
const PUB = path.join(ROOT, 'public')

const C = {
  top: '#FF8A4C',
  left: '#FC671A',
  right: '#C2410C',
  seam: '#FFF4EC',
  tape: '#FFD3B5',
  panel: '#FFFFFF',
  module: '#C2410C',
  star: '#FFB627',
  starDot: '#FFF6E5',
  starSmall: '#FFD98A',
  tile: '#FFF3EA',
  tileLine: '#F9C7A3',
}

/* ---------------------------------------------------------------- QR pattern (21 × 21, deterministic) */
function qrModules() {
  const N = 21
  const cells = []
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= N - 7) || (r >= N - 7 && c < 7)
  let seed = 20260
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (finder(r, c)) continue
    if ((r === 7 && c < 8) || (c === 7 && r < 8) || (r === 7 && c >= N - 8) || (c === N - 8 && r < 8) || (r === N - 8 && c < 8) || (c === 7 && r >= N - 8)) continue
    if (rnd() < 0.5) cells.push([r, c])
  }
  return { N, cells }
}

/** Left-face content in face-local units (u: 0–100 along the face, v: 0–100 downwards). */
function qrPanel() {
  const { N, cells } = qrModules()
  const x0 = 14, y0 = 21.5, w = 72, h = 62
  const cw = w / N, ch = h / N
  const rect = (r, c, rw, rh, fill, rx = 0) =>
    `<rect x="${(x0 + c * cw).toFixed(2)}" y="${(y0 + r * ch).toFixed(2)}" width="${(rw * cw).toFixed(2)}" height="${(rh * ch).toFixed(2)}" rx="${rx}" fill="${fill}"/>`
  const finder = (r, c) =>
    rect(r, c, 7, 7, C.module, 1.6) + rect(r + 1, c + 1, 5, 5, C.panel, 0.9) + rect(r + 2, c + 2, 3, 3, C.module, 0.6)
  return [
    `<rect x="9" y="16.5" width="82" height="72" rx="5" fill="${C.panel}"/>`,
    finder(0, 0), finder(0, N - 7), finder(N - 7, 0),
    ...cells.map(([r, c]) => rect(r, c, 0.92, 0.9, C.module, 0.3)),
  ].join('')
}

/** The mark in the original 1024 design space (bounding box ≈ 252,150 → 940,812). */
function markGroup() {
  return `
  <g>
    <polygon points="512,233 760,375 512,512 265,375" fill="${C.top}"/>
    <polygon points="265,375 512,512 512,798 265,658" fill="${C.left}"/>
    <polygon points="512,512 760,375 760,658 512,798" fill="${C.right}"/>
    <g transform="matrix(2.47 -1.42 2.47 1.37 265 375)"><rect x="25" y="4" width="68" height="15" fill="${C.tape}" opacity="0.85"/></g>
    <g transform="matrix(2.47 1.37 0 2.83 265 375)">${qrPanel()}</g>
    <polyline points="265,375 512,512 760,375" fill="none" stroke="${C.seam}" stroke-width="6" stroke-linejoin="round"/>
    <line x1="512" y1="512" x2="512" y2="798" stroke="${C.seam}" stroke-width="6"/>
    <path d="M790 186 Q801 316 934 328 Q801 340 790 470 Q779 340 646 328 Q779 316 790 186 Z" fill="${C.star}"/>
    <circle cx="790" cy="328" r="21" fill="${C.starDot}"/>
    <path d="M882 150 Q886 184 920 188 Q886 192 882 226 Q878 192 844 188 Q878 184 882 150 Z" fill="${C.starSmall}"/>
  </g>`
}
const BBOX = { x: 252, y: 146, w: 690, h: 668 }

/** SVG of size W×H. bg: 'none' | 'tile' (rounded app tile) | 'full' (full-bleed square); scale = share of the shorter side used by the mark. */
function svg(W, H, { bg = 'none', scale = 0.9 } = {}) {
  const s = (Math.min(W, H) * scale) / Math.max(BBOX.w, BBOX.h)
  const tx = (W - BBOX.w * s) / 2 - BBOX.x * s
  const ty = (H - BBOX.h * s) / 2 - BBOX.y * s
  let back = ''
  if (bg === 'tile') {
    const r = Math.min(W, H) * 0.2, i = Math.min(W, H) * 0.024
    back = `<rect width="${W}" height="${H}" rx="${r}" fill="${C.tile}"/>` +
      `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${H - 2 * i}" rx="${r - i}" fill="none" stroke="${C.tileLine}" stroke-width="${Math.max(1, Math.min(W, H) * 0.008)}"/>`
  } else if (bg === 'full') {
    back = `<rect width="${W}" height="${H}" fill="${C.tile}"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${back}<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)})">${markGroup()}</g></svg>`
}

const pngSize = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

function variantFor(rel, W, H) {
  const name = path.basename(rel)
  if (rel.includes('maskable')) return { bg: 'full', scale: 0.62 }
  if (rel.includes('ios')) return { bg: 'full', scale: 0.78 }
  if (rel.includes('windows')) {
    if (/unplated/i.test(name)) return { bg: 'none', scale: 0.96 }
    if (/Wide|SplashScreen/i.test(name)) return { bg: 'full', scale: 0.72 }
    return { bg: 'full', scale: 0.7 }
  }
  return { bg: 'tile', scale: 0.74 } // android launcher icons (purpose "any")
}

;(async () => {
  // Vector sources used by the app.
  fs.writeFileSync(path.join(PUB, 'logispark-mark.svg'), svg(BBOX.w, BBOX.h, { bg: 'none', scale: 1 }))
  fs.writeFileSync(path.join(PUB, 'logispark-icon.svg'), svg(512, 512, { bg: 'tile', scale: 0.74 }))
  fs.writeFileSync(path.join(PUB, 'favicon.svg'), svg(64, 64, { bg: 'tile', scale: 0.8 }))

  const files = []
  for (const dir of ['android', 'ios', 'maskable', 'windows']) {
    for (const f of fs.readdirSync(path.join(PUB, 'images', dir))) if (f.endsWith('.png')) files.push(path.join('images', dir, f))
  }
  const browser = await chromium.launch()
  const page = await browser.newPage()
  for (const rel of files) {
    const abs = path.join(PUB, rel)
    const [W, H] = pngSize(abs)
    await page.setViewportSize({ width: W, height: H })
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg(W, H, variantFor(rel, W, H))}</body></html>`)
    await page.screenshot({ path: abs, omitBackground: true, clip: { x: 0, y: 0, width: W, height: H } })
  }
  // Mark as PNG (for places that need a bitmap, e.g. the report).
  const [mw, mh] = [BBOX.w, BBOX.h]
  await page.setViewportSize({ width: mw, height: mh })
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(mw, mh, { bg: 'none', scale: 1 })}</body></html>`)
  await page.screenshot({ path: path.join(PUB, 'logispark-mark.png'), omitBackground: true })
  await browser.close()
  console.log(`rendered ${files.length} icons + logispark-mark.svg/.png, logispark-icon.svg, favicon.svg`)
})()

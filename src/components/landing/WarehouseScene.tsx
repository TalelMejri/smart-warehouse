/**
 * Landing hero: a live 3D warehouse in Derbigum colours (navy + orange).
 * Racks of pallets coloured by zone, a QR scanning beam that sweeps the aisle and "reads" each pallet
 * (it lights up and a QR tag pops above it), a forklift carrying a pallet, rising data particles,
 * slow orbit + pointer parallax. Pauses when off-screen or in a background tab; a still frame for
 * reduced-motion users. Loaded lazily so three.js only downloads on the landing page.
 */
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const ORANGE = 0xfc671a
const ZONE_COLORS = [0xfc671a, 0x2f6fdb, 0x1fa36f, 0xe0a030, 0x8b6fd6]

function qrTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = '#001134'
  const cell = 64 / 13
  // Finder squares + pseudo-random modules: reads as a QR code at a glance.
  const finder = (x: number, y: number) => {
    g.fillRect(x * cell, y * cell, cell * 4, cell * 4)
    g.fillStyle = '#fff'
    g.fillRect((x + 1) * cell, (y + 1) * cell, cell * 2, cell * 2)
    g.fillStyle = '#001134'
  }
  finder(0.5, 0.5)
  finder(8.5, 0.5)
  finder(0.5, 8.5)
  let seed = 7
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 13; x++) {
      if ((x < 5 && y < 5) || (x > 7 && y < 5) || (x < 5 && y > 7)) continue
      seed = (seed * 9301 + 49297) % 233280
      if (seed / 233280 > 0.52) g.fillRect(x * cell, y * cell, cell, cell)
    }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Scene colours per page theme: the floor and fog must equal the page background so the scene has no edge. */
const PALETTE = {
  dark: { bg: 0x000a22, grid1: 0x1d3a7a, grid2: 0x0a1f4d, frame: 0x8ea3c7, hemi: 1.1, particles: 0.7 },
  light: { bg: 0xeef2f8, grid1: 0xb9c3d6, grid2: 0xd5dcea, frame: 0x5b6b88, hemi: 1.5, particles: 0.9 },
}

export default function WarehouseScene({ className, mode = 'dark', onReady }: { className?: string; mode?: 'light' | 'dark'; onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      onReady?.()
      return // no WebGL: the CSS backdrop stays
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)

    const pal = PALETTE[mode]
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(pal.bg, 24, 52)
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200)

    scene.add(new THREE.HemisphereLight(0xbfd4ff, mode === 'dark' ? 0x000814 : 0x8899bb, pal.hemi))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6)
    sun.position.set(8, 16, 10)
    scene.add(sun)
    const warm = new THREE.PointLight(ORANGE, 30, 30, 2)
    warm.position.set(0, 6, 0)
    scene.add(warm)

    // Grid
    // No solid floor: the grid alone lets the page background (and its glows) show through, so the scene has no edge.
    const grid = new THREE.GridHelper(80, 80, pal.grid1, pal.grid2)
    ;(grid.material as THREE.Material).transparent = true
    ;(grid.material as THREE.Material).opacity = 0.55
    grid.position.y = 0.01
    scene.add(grid)

    // Racks with pallets
    const frameMat = new THREE.MeshStandardMaterial({ color: pal.frame, metalness: 0.6, roughness: 0.4 })
    const beamMat = new THREE.MeshStandardMaterial({ color: ORANGE, metalness: 0.3, roughness: 0.5 })
    const post = new THREE.BoxGeometry(0.12, 4.2, 0.12)
    const beam = new THREE.BoxGeometry(1.9, 0.1, 0.1)
    const palletGeo = new THREE.BoxGeometry(1.5, 0.9, 1.1)
    const baseGeo = new THREE.BoxGeometry(1.6, 0.14, 1.2)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: 0.9 })
    const pallets: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; x: number; glow: number; tag: THREE.Sprite }[] = []
    const tagMat = new THREE.SpriteMaterial({ map: qrTexture(), transparent: true, depthTest: false })
    const rows = [-5, -1.6, 1.6, 5]
    const bays = 7
    rows.forEach((z, ri) => {
      for (let b = 0; b < bays; b++) {
        const x = (b - (bays - 1) / 2) * 2
        for (const dx of [-0.95, 0.95]) for (const dz of [-0.6, 0.6]) {
          const p = new THREE.Mesh(post, frameMat)
          p.position.set(x + dx, 2.1, z + dz)
          scene.add(p)
        }
        for (let lvl = 0; lvl < 3; lvl++) {
          const y = 0.15 + lvl * 1.35
          for (const dz of [-0.6, 0.6]) {
            const bm = new THREE.Mesh(beam, beamMat)
            bm.position.set(x, y, z + dz)
            scene.add(bm)
          }
          if ((b * 7 + lvl * 3 + ri * 5) % 6 === 0) continue // some free positions
          const color = ZONE_COLORS[(ri + b + lvl) % ZONE_COLORS.length]
          const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.06 })
          const base = new THREE.Mesh(baseGeo, baseMat)
          base.position.set(x, y + 0.13, z)
          scene.add(base)
          const m = new THREE.Mesh(palletGeo, mat)
          m.position.set(x, y + 0.65, z)
          scene.add(m)
          const tag = new THREE.Sprite(tagMat.clone())
          tag.scale.set(0.55, 0.55, 1)
          tag.position.set(x, y + 1.35, z)
          tag.material.opacity = 0
          scene.add(tag)
          pallets.push({ mesh: m, mat, x, glow: 0, tag })
        }
      }
    })

    // Scanning beam (a translucent orange plane sweeping along the racks)
    const scanMat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false, blending: mode === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending })
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 5, 1, 1), scanMat)
    const scanWide = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), scanMat)
    scan.add(scanWide)
    scanWide.rotation.y = Math.PI / 2
    scan.position.y = 2.5
    scene.add(scan)

    // Forklift with a pallet, driving in the central aisle
    const fork = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1), new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.5 }))
    body.position.y = 0.6
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x0b2050, roughness: 0.3, metalness: 0.5 }))
    cab.position.set(-0.2, 1.4, 0)
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2, 0.8), frameMat)
    mast.position.set(0.8, 1.1, 0)
    const load = new THREE.Mesh(palletGeo, new THREE.MeshStandardMaterial({ color: 0x1fa36f, roughness: 0.6 }))
    load.position.set(1.55, 0.9, 0)
    load.scale.set(0.9, 0.9, 0.9)
    fork.add(body, cab, mast, load)
    scene.add(fork)

    // Rising data particles
    const N = 260
    const pos = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30
      pos[i * 3 + 1] = Math.random() * 9
      pos[i * 3 + 2] = (Math.random() - 0.5) * 22
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: ORANGE, size: 0.07, transparent: true, opacity: pal.particles, depthWrite: false }))
    scene.add(particles)

    // Sizing
    const resize = () => {
      const w = el.clientWidth || 1
      const h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.fov = w < 640 ? 50 : 38
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    // Pointer parallax
    let px = 0
    let py = 0
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth - 0.5) * 2
      py = (e.clientY / window.innerHeight - 0.5) * 2
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    // Animation
    let raf = 0
    let visible = true
    let last = performance.now()
    let time = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time += dt
      const angle = time * 0.06
      camera.position.set(Math.sin(angle) * 20 + px * 1.5, 11 + py * -1.2, Math.cos(angle) * 20)
      camera.lookAt(0, 1.6, 0)

      const sx = Math.sin(time * 0.45) * 7.5
      scan.position.x = sx
      for (const p of pallets) {
        if (Math.abs(p.x - sx) < 0.35) p.glow = 1
        p.glow = Math.max(0, p.glow - dt * 0.6)
        p.mat.emissiveIntensity = 0.06 + p.glow * 0.9
        p.tag.material.opacity = Math.min(1, p.glow * 1.6)
        p.tag.position.y = p.mesh.position.y + 0.75 + (1 - p.glow) * 0.25
      }
      fork.position.set(Math.sin(time * 0.25) * 9, 0, 0)
      fork.rotation.y = Math.cos(time * 0.25) >= 0 ? 0 : Math.PI
      warm.position.x = sx

      const arr = pGeo.attributes.position.array as Float32Array
      for (let i = 0; i < N; i++) {
        arr[i * 3 + 1] += dt * (0.25 + (i % 5) * 0.08)
        if (arr[i * 3 + 1] > 9) arr[i * 3 + 1] = 0
      }
      pGeo.attributes.position.needsUpdate = true

      renderer.render(scene, camera)
      if (visible && !reduced) raf = requestAnimationFrame(frame)
    }
    const start = () => {
      cancelAnimationFrame(raf)
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    if (reduced) {
      time = 6
      frame(performance.now())
    } else {
      frame(performance.now())
      start()
    }
    // First frame drawn: the landing page can appear complete.
    requestAnimationFrame(() => onReady?.())

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && !document.hidden
      if (visible && !reduced) start()
    })
    io.observe(el)
    const onVis = () => {
      visible = !document.hidden
      if (visible && !reduced) start()
    }
    document.addEventListener('visibilitychange', onVis)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis)
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  return <div ref={host} className={className} aria-hidden="true" />
}

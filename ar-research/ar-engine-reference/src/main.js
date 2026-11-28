// ── UI element refs (created by index.html, wired up after DOM ready) ──

const $ = (id) => document.getElementById(id)

// ── Image viewer: zoom + drag state ──
let scale = 1
let posX = 0
let posY = 0
let isDragging = false
let startX = 0
let startY = 0
let lastTouchDist = 0

function resetImageTransform() {
  scale = 1
  posX = 0
  posY = 0
  applyImageTransform()
}

function applyImageTransform() {
  const img = $('zoomImage')
  if (img) img.style.transform = `translate(${posX}px, ${posY}px) scale(${scale})`
}

function clampScale(s) {
  return Math.min(Math.max(s, 0.5), 5)
}

// ── Touch distance helper ──
function touchDist(e) {
  const [a, b] = [e.touches[0], e.touches[1]]
  return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)
}

// ── Wire up the image viewer interactions ──
function initImageViewer() {
  const container = $('imageContainer')

  // Scroll-wheel zoom
  container.addEventListener('wheel', (e) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.15 : 0.15
    scale = clampScale(scale + delta)
    applyImageTransform()
  }, {passive: false})

  // Mouse drag
  container.addEventListener('mousedown', (e) => {
    isDragging = true
    startX = e.clientX - posX
    startY = e.clientY - posY
  })
  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return
    posX = e.clientX - startX
    posY = e.clientY - startY
    applyImageTransform()
  })
  window.addEventListener('mouseup', () => { isDragging = false })

  // Touch drag + pinch-zoom
  container.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isDragging = true
      startX = e.touches[0].clientX - posX
      startY = e.touches[0].clientY - posY
    } else if (e.touches.length === 2) {
      isDragging = false
      lastTouchDist = touchDist(e)
    }
  }, {passive: true})

  container.addEventListener('touchmove', (e) => {
    e.preventDefault()
    if (e.touches.length === 1 && isDragging) {
      posX = e.touches[0].clientX - startX
      posY = e.touches[0].clientY - startY
      applyImageTransform()
    } else if (e.touches.length === 2) {
      const dist = touchDist(e)
      const diff = dist - lastTouchDist
      scale = clampScale(scale + diff * 0.008)
      lastTouchDist = dist
      applyImageTransform()
    }
  }, {passive: false})

  container.addEventListener('touchend', () => { isDragging = false })
}

// ── AR buttons state ──
let arButtonsVisible = false

// ── Show / hide helpers ──
function show(el) {
  el.style.display = ''
  el.setAttribute('data-entering', '')
  el.addEventListener('animationend', () => el.removeAttribute('data-entering'), {once: true})
}
function hide(el) { el.style.display = 'none' }

// ── Screen transitions ──
function openVideoScreen() {
  const overlay = $('videoOverlay')
  const video = $('videoPlayer')
  const viewBtn = $('viewImageBtn')
  viewBtn.classList.remove('visible')
  show(overlay)
  hide($('watchVideoBtn'))
  video.currentTime = 0
  video.play().catch(() => {})
}

function closeVideoScreen() {
  const video = $('videoPlayer')
  video.pause()
  video.currentTime = 0
  $('viewImageBtn').classList.remove('visible')
  hide($('videoOverlay'))
  show($('watchVideoBtn'))
}

function openImageScreen() {
  const video = $('videoPlayer')
  video.pause()
  resetImageTransform()
  show($('imageOverlay'))
}

function closeImageScreen() {
  hide($('imageOverlay'))
}

function closeAR() {
  // Hide the UI buttons for a clean AR view; model stays placed.
  // Tap the scene again to bring buttons back.
  hide($('watchVideoBtn'))
  hide($('closeAR'))
  arButtonsVisible = false
}

// ── Wire up buttons once DOM is ready ──
function initUI() {
  $('watchVideoBtn').addEventListener('click', openVideoScreen)
  $('closeVideo').addEventListener('click', closeVideoScreen)
  $('viewImageBtn').addEventListener('click', openImageScreen)
  $('closeImage').addEventListener('click', closeImageScreen)
  $('closeAR').addEventListener('click', closeAR)

  const video = $('videoPlayer')
  const viewBtn = $('viewImageBtn')
  video.addEventListener('timeupdate', () => {
    if (video.duration && video.currentTime >= video.duration - 5) {
      viewBtn.classList.add('visible')
    }
  })

  initImageViewer()
}

// Defer until DOM ready (bundle.js loads before the rest of body)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initUI)
} else {
  initUI()
}

// ── A-Frame tap-place-cursor component ──

const tapPlaceCursorComponent = {
  init() {
    this.hasPlaced = false
    this.raycaster = new THREE.Raycaster()
    this.camera = document.getElementById('camera')
    this.threeCamera = this.camera.getObject3D('camera')
    this.ground = document.getElementById('ground')
    this.model = document.getElementById('elliot')
    this.cursorGroup = document.getElementById('cursorGroup')

    this.rayOrigin = new THREE.Vector2(0, 0)
    this.cursorLocation = new THREE.Vector3(0, 0, 0)

    this.el.sceneEl.addEventListener('click', () => {
      if (!this.hasPlaced) {
        // First tap: place the model
        this.hasPlaced = true

        const pos = this.el.object3D.position
        this.model.setAttribute('position', {x: pos.x, y: -2, z: pos.z})
        this.model.setAttribute('visible', true)

        // Hide cursor rings
        this.cursorGroup.setAttribute('visible', false)

        // Show UI buttons after a brief pause
        setTimeout(() => {
          show($('watchVideoBtn'))
          show($('closeAR'))
          arButtonsVisible = true
        }, 600)
      } else if (!arButtonsVisible) {
        // Model already placed, buttons were hidden — bring them back
        show($('watchVideoBtn'))
        show($('closeAR'))
        arButtonsVisible = true
      }
    })
  },

  tick() {
    if (this.hasPlaced) return

    this.raycaster.setFromCamera(this.rayOrigin, this.threeCamera)
    const intersects = this.raycaster.intersectObject(this.ground.object3D, true)

    if (intersects.length > 0) {
      this.cursorLocation.copy(intersects[0].point)
      this.cursorLocation.y = 0.1
    }

    this.el.object3D.position.lerp(this.cursorLocation, 0.4)
    this.el.object3D.rotation.y = this.threeCamera.rotation.y
  },
}

export {tapPlaceCursorComponent}

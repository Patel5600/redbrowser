// Decorative contour field. No values from the datasets are encoded here.
const canvas = document.querySelector('.visual canvas')
const ctx = canvas.getContext('2d')
if (ctx) {
  const motion = document.querySelector('#motion')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = reduce.matches,
    visible = true,
    frame,
    phase = 0,
    last = 0
  const { sin, cos, exp } = Math
  const bell = (x) => exp(-x * x)
  function draw() {
    ctx.clearRect(0, 0, 900, 490)
    // A ruled surface projected onto the page; the narrow folds are dense in ink.
    const rows = 101,
      cols = 212
    const drift = 0.043 * sin(phase)
    ctx.lineWidth = 0.68
    for (let i = 0; i < rows; i++) {
      const z = i / (rows - 1)
      const scale = sin(z * 3.14159)
      const ridge = 0.61 + 0.17 * cos(4.6 * z + 0.3) + drift
      const crest = 0.33 + 0.12 * sin(z * 6 + phase * 0.5)
      const edge = i % 5 === 0
      ctx.strokeStyle = edge ? '#ef241d85' : '#f326211f'
      ctx.fillStyle = edge ? '#df1510' : '#ed2019'
      const line = new Path2D()
      const dots = new Path2D()
      for (let j = 0; j < cols; j++) {
        const t = j / (cols - 1)
        const w = t + 0.09 * sin(z * 5 + t * 6 + phase * 0.4) * sin(Math.PI * t)
        const x = w * 930 - 10
        const wave =
          165 * bell((t - ridge) / 0.167) * (0.98 - 0.38 * z) +
          85 * bell((t - crest) / 0.143) * (0.63 + 0.37 * cos(z * 5)) -
          84 * bell((t - 0.82) / 0.19) * sin(6 * z + phase * 0.6) +
          53 * sin(11 * t + 5.6 * z + 0.42 * phase)
        const y = 236 + 158 * z - wave + 14 * sin(t * 14 - 7 * z)
        const radius = (0.76 + 0.67 * scale + 0.21 * sin(t * 25 + 4 * z)) * (edge ? 1.12 : 1)
        line.lineTo(x, y)
        dots.moveTo(x + radius, y)
        dots.arc(x, y, radius, 0, Math.PI * 2)
      }
      ctx.stroke(line)
      ctx.fill(dots)
    }
  }
  function tick(time) {
    if (time - last > 80) {
      phase += Math.min(time - last, 110) * 0.00036
      last = time
      draw()
    }
    frame = requestAnimationFrame(tick)
  }
  function update() {
    cancelAnimationFrame(frame)
    motion.hidden = false
    motion.classList.toggle('paused', paused)
    motion.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation')
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(tick)
  }
  motion.onclick = () => {
    paused = !paused
    update()
  }
  reduce.onchange = () => {
    paused = reduce.matches
    update()
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    update()
  }).observe(canvas)
  document.addEventListener('visibilitychange', update)
  canvas.width = 1620
  canvas.height = 882
  ctx.scale(1.8, 1.8)
  draw()
  update()
}

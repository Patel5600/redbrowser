// Procedural plate illustrations. No measurements or trend lines.
for (const canvas of document.querySelectorAll('[data-art]')) {
  const c = canvas.getContext('2d'),
    pi = Math.PI,
    tau = 2 * pi,
    { cos, sin } = Math
  c.scale(3, 3)
  c.translate(150, 60)
  const red = '#d53620',
    ink = '#242621',
    cream = '#f8f7f2'
  function line(points, color = ink, w = 0.6, fill) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    if (fill) {
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
  const ring = (x, y, r, col, w, fill) =>
    line(
      seq(90, (t) => [x + r * cos(t * tau), y + r * sin(t * tau)]),
      col,
      w,
      fill,
    )
  const polar = (a, r) => [r * cos(a), r * sin(a)]
  for (let x = -126; x <= 126; x += 9)
    for (let y = -45; y <= 45; y += 9) {
      c.fillStyle = '#c4c2ba'
      c.fillRect(x, y, 0.77, 0.77)
    }
  if (canvas.dataset.art === 'ai') {
    // Twisted toroidal grid with hidden surfaces painted back to front.
    const at = (a, b) => {
      const r = 68 + 25 * cos(b) + 9 * cos(3 * a)
      return [
        1.29 * r * cos(a),
        0.33 * r * sin(a) + 22 * sin(b) + 13 * cos(2 * a + 0.5),
        r * sin(a) - 8 * sin(b),
      ]
    }
    let faces = []
    for (let i = 0; i < 108; i++)
      for (let j = 0; j < 36; j++) {
        const pts = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ].map(([a, b]) => at((a * tau) / 108, (b * tau) / 36))
        faces.push([pts.reduce((s, p) => s + p[2], 0), pts, j])
      }
    for (const [, pts, j] of faces.sort((a, b) => a[0] - b[0])) line(pts, j < 4 ? red : ink, 0.42, cream)
  } else if (canvas.dataset.art === 'health') {
    c.rotate(-0.14)
    const point = (x, d = 0) => [x, 32 * sin(x / 17 + d)]
    for (let x = -119; x <= 119; x += 3.5) {
      const t = x / 17
      line([point(x), point(x, pi)], '#494944', 0.65)
      ring(...point(x), 1.6, red, 0.7, red)
      ring(...point(x, pi), 1.6, ink, 0.7, ink)
    }
    for (let j = -5; j <= 5; j++)
      for (let d of [0, pi])
        line(
          seq(260, (t) => point(244 * t - 122, d + j * 0.044)),
          d ? ink : red,
          0.56,
        )
  } else {
    function gear(x, y, n, angle, col) {
      c.save()
      c.translate(x, y)
      c.rotate(angle)
      const r = n * 1.65
      line(
        Array.from({ length: n }, (_, i) =>
          [
            [0, -2],
            [0.16, -2],
            [0.3, 2.8],
            [0.62, 2.8],
            [0.78, -2],
          ].map(([s, h]) => polar(((i + s) * tau) / n, r + h)),
        ).flat(),
        col,
        1,
        cream,
      )
      for (let s of [5, 7, r * 0.65, r * 0.79]) ring(0, 0, r - s, col, 0.72)
      for (let i = 0; i < 6; i++) {
        c.rotate(pi / 3)
        ring(0.62 * r, 0, r * 0.15, col, 1)
        ring(0.62 * r, 0, r * 0.115, col, 0.45)
      }
      for (let i = 0; i < 80; i++)
        line([polar((i * tau) / 80, r - 8), polar((i * tau) / 80, r - 9.6)], col, 0.45)
      c.restore()
    }
    gear(-48, 1, 29, 0.02, ink)
    gear(28, -7, 17, 0.18, red)
    gear(83, 14, 19, 0.13, ink)
    for (let [x, y] of [
      [-48, 1],
      [28, -7],
      [83, 14],
    ]) {
      line(
        [
          [x - 12, y],
          [x + 12, y],
        ],
        ink,
        0.4,
      )
      line(
        [
          [x, y - 12],
          [x, y + 12],
        ],
        ink,
        0.4,
      )
    }
  }
}

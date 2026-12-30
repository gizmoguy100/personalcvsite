const figure = document.querySelector('#slot4')
const load = figure.querySelector('[data-load]')
const panel = figure.querySelector('.dac-interactive')
const status = figure.querySelector('[role=status]')
const canvas = panel.querySelector('canvas')
const cut = panel.querySelector('[name=cut]')
const out = panel.querySelector('[name=out]')

load.hidden = false
load.onclick = async () => {
  load.disabled = true
  status.textContent = 'Loading the 3D model…'
  try {
    const T = await import(figure.dataset.three)
    const renderer = new T.WebGLRenderer({ canvas, antialias: true })
    const { scene } = await new T.GLTFLoader().loadAsync(figure.dataset.model)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setClearColor(0x233844)
    scene.add(new T.HemisphereLight(0xfffaff, 0xc4dbff, 1.8))
    const light = new T.DirectionalLight(0xfff2df, 2.1)
    light.position.set(1, 2, 1)
    scene.add(light)
    const camera = new T.PerspectiveCamera(36, 1, 0.4, 1500)
    const controls = new T.OrbitControls(camera, canvas)
    controls.minDistance = 14
    controls.maxDistance = 550
    const draw = () => renderer.render(scene, camera)
    controls.addEventListener('change', draw)
    const offsets = new Map()
    const boardMaterials = []
    const hint = panel.querySelector('[data-hint]')
    let tracing = false
    scene.traverse(node => {
      if (node.userData.plug) offsets.set(node, node.position.x)
      if (node.userData.paddle) node.traverse(part => {
        if (!part.isMesh) return
        part.material = part.material.clone()
        boardMaterials.push(part.material)
      })
      // Keep the metallic parts readable without an environment map.
      if (node.material?.metalness > 0.4) node.material.metalness = 0.35
    })
    function update() {
      if (!cut.checked) tracing = false
      for (const material of boardMaterials) {
        material.transparent = tracing
        material.depthWrite = !tracing
        material.opacity = tracing ? 0.2 : 1
        material.needsUpdate = true
      }
      for (const [node, x] of offsets) node.position.x = x + (out.checked ? 19 : 0)
      scene.traverse(node => {
        if (node.userData.pin) node.visible = !tracing || [4, 5].includes(node.userData.pin)
        if (node.userData.cover) node.visible = !cut.checked
        if (node.userData.cut) node.visible = cut.checked
        if (node.name === 'base') node.visible = !(cut.checked && out.checked)
      })
      hint.textContent = tracing
        ? 'Illustrative route: follow SDA (cyan) and SCL (pink) from underneath, up through the two vias and across to the chip. Other contacts are hidden.'
        : 'Pins 4 and 5 are underneath. Select “Trace I²C” to see through the board.'
      draw()
    }
    function view(name) {
      const wide = name === 'wide'
      const pins = name === 'pins'
      tracing = name === 'route'
      out.checked = pins || tracing
      cut.checked = true
      controls.target.set(...(wide ? [16, 5, 6] : tracing ? [52, 3, 0] : pins ? [40, 2, 0] : [33, 4, 0]))
      const delta = new T.Vector3(...(wide ? [0, 190, 38] : tracing ? [-5, 12, 18] : pins ? [0, -45, 0.1] : [14, 36, 22]))
      camera.position.copy(controls.target).addScaledVector(delta, Math.max(1, 1.35 / camera.aspect))
      controls.update()
      update()
    }
    cut.onchange = update
    out.onchange = () => {
      if (tracing) {
        const shift = out.checked ? 19 : -19
        camera.position.x += shift
        controls.target.x += shift
      }
      update()
    }
    panel.querySelectorAll('[data-view]').forEach(button => {
      button.onclick = () => view(button.dataset.view)
    })
    canvas.onkeydown = event => {
      const step = {
        ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0],
        ArrowUp: [0, 0.1], ArrowDown: [0, -0.1],
        '+': [0, 0, 0.9], '=': [0, 0, 0.9], '-': [0, 0, 1.1]
      }[event.key]
      if (!step) return
      event.preventDefault()
      const [azimuth, elevation, zoom = 1] = step
      const a = controls.getAzimuthalAngle() + azimuth
      const p = Math.min(Math.PI - 0.01, Math.max(0.01, controls.getPolarAngle() + elevation))
      camera.position.setFromSphericalCoords(controls.getDistance() * zoom, p, a).add(controls.target)
      controls.update()
    }
    function resize() {
      camera.aspect = canvas.clientWidth / canvas.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
      draw()
    }
    panel.hidden = false
    resize()
    view('socket')
    new ResizeObserver(resize).observe(canvas)
    status.textContent = ''
    load.hidden = true
    canvas.focus({preventScroll: true})
    panel.scrollIntoView({block: 'nearest'})
  } catch (error) {
    console.error(error)
    panel.hidden = true
    load.disabled = false
    status.textContent = 'The 3D view couldn’t load. The full-size diagram shows all three views.'
  }
}

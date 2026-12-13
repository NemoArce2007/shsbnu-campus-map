import * as THREE from 'three'
import { seeded, canvasTexture } from './buildingMaterials'

// A low layer of fine grass behind the individually modelled blades. Each
// tuft is crossed, follows a fixed bearing in world space and shades from root
// to tip. No view-facing sprites or transparent sorting along the path.
export function sward() {
  const random = seeded(41635)
  const grass = canvasTexture((ctx, size) => {
    for (let tile = 0; tile < 4; tile++) {
      ctx.save()
      const side = size / 2
      ctx.translate(tile%2*side, Math.floor(tile/2)*side)
      ctx.scale(side,side)
      ctx.beginPath()
      ctx.rect(.008, .008, .984, .984)
      ctx.clip()
      const wind = (random() - .5)*.17
      for (let n = 0; n < 150; n++) {
        const x = .077 + .846*random()
        const h = (.31+.64*random())*(1-.38*Math.abs(2*x-1))
        const w = .004+.014*random()
        const dx = .18*(x-.5) + .29*(random()-.5) + wind
        const c = Math.round(149 + 103*random())
        ctx.fillStyle = 'rgb(' + [c+n%14, c, c-29] + ')'
        ctx.beginPath()
        ctx.moveTo(x-w,1)
        ctx.quadraticCurveTo(x-w+dx*.12,1-h*.81,x+dx,1-h)
        ctx.quadraticCurveTo(x+w+dx*.14,1-h*.74,x+w,1)
        ctx.fill()
      }
      ctx.restore()
    }
  }, undefined, 512)
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], normals: number[] = [], index: number[] = []
  const tip = new THREE.Color('#97b16b'), root = new THREE.Color('#394b2a')
  function scatter(p: THREE.Vector3, scale: number, green: number) {
    const yaw = random()*Math.PI
    const radius = scale * (.184 + .108*random())
    const light = (.61 + .82*random())*green
    for (const angle of [yaw, yaw+1.55]) {
      const v = positions.length / 3
      const tile = Math.floor(4*random())
      const dx = Math.cos(angle), dz = Math.sin(angle)
      const h = scale*(.118+.079*random()) + .034
      for (const y of [0,1]) {
        for (const sign of [-1,1]) {
          const length = radius * sign
          positions.push(p.x + dx*length + y*.018, p.y - .035 + h*y, p.z + dz*length)
          normals.push(.28*dz,.96,-.28*dx)
          uv.push((tile % 2 + .5 + sign*.49)/2, (Math.floor(tile/2)+.015+.97*y)/2)
          const c = y ? tip : root
          colors.push(c.r*light*(.61+.39*green),c.g*light,c.b*light*(1.65-.65*green))
        }
      }
      index.push(v,v+1,v+2,v+2,v+1,v+3)
    }
  }
  function mesh() {
    const geometry = new THREE.BufferGeometry()
    for (const [name,values] of Object.entries({position:positions,normal:normals,color:colors,uv})) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values,name === 'uv' ? 2 : 3))
    }
    geometry.setIndex(index)
    const mat = new THREE.MeshLambertMaterial({
      map: grass, alphaTest: .39, side: THREE.DoubleSide, vertexColors: true,
    })
    // The normals describe the upward-facing patch on both sides.
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal *= faceDirection;')
        .replace('#include <map_fragment>', `
          #include <map_fragment>
          // A partially covered texel should still carry the colour of the grass tip.
          diffuseColor.rgb /= mix(1., max(.39, diffuseColor.a), .64);
        `)
    }
    const ground = new THREE.Mesh(geometry,mat)
    ground.name = '草被'
    ground.receiveShadow = true
    return ground
  }
  return { scatter, mesh }
}

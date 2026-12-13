import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { collect } from './layout.mjs'
import { checkModel } from './check.mjs'

function blenderPath() {
  if (process.env.BLENDER) return process.env.BLENDER
  if (process.platform === 'darwin') return '/Applications/Blender.app/Contents/MacOS/Blender'
  if (process.platform === 'win32') {
    for (const root of [join(process.env.LOCALAPPDATA,'Programs'),process.env.ProgramFiles]) {
      const dir = join(root,'Blender Foundation')
      if (!existsSync(dir)) continue
      const folder = readdirSync(dir).filter(d => /^blender[ -]4\.5/i.test(d))
        .sort((a,b) => b.localeCompare(a,'en',{numeric:true})).find(d => existsSync(join(dir,d,'blender.exe')))
      if (folder) return join(dir, folder, 'blender.exe')
    }
  }
  return 'blender'
}

const cache = '.blender-build'
mkdirSync(cache, { recursive:true })
const input = process.argv.indexOf('--from')
const from = input === -1 ? null : process.argv[input+1]
if (input !== -1 && (!from?.toLowerCase().endsWith('.blend') || !existsSync(from))) {
  throw new Error('Pass an existing .blend file to --from')
}
if (!from) await collect()
const run = spawnSync(blenderPath(), ['--background','--factory-startup','--disable-autoexec',
  ...(from ? [resolve(from)] : []), '--python-exit-code','1','--python','tools/blender/campus.py','--',
  ...(from ? ['--publish'] : [])],
{ stdio:'inherit', env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'} })
if (run.error) throw run.error
if (run.status !== 0) throw new Error('Blender did not finish the export: ' + (run.signal || run.status))
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder})
const model = await io.read(cache+'/architecture.glb')
// Keep sub-centimetre differences between parapets, rails, lettering and trim.
await model.transform(weld(), meshopt({encoder:MeshoptEncoder, level:'high',
  quantizePosition:16, quantizeTexcoord:16, quantizeNormal:10, quantizeColor:8}))
mkdirSync('src/models', {recursive:true})
const candidate = cache + '/campus.glb'
await io.write(candidate, model)
await checkModel(candidate)
renameSync(candidate, 'src/models/campus.glb')

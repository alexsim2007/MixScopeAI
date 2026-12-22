import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const env = { ...process.env }
delete env.NODE_TEST_CONTEXT
const tool = fileURLToPath(new URL('../../tools/tdd.mjs', import.meta.url))
const id = 'M01-half'
function example(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'mixscope-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  for (const dir of ['src', 'tests/unit']) mkdirSync(join(cwd,dir), { recursive: true })
  const file = 'tests/unit/peak.test.ts'
  const write = (p, s) => writeFileSync(join(cwd,p),s)
  const implement = value => write('src/level.ts', 'export function db(a: number) { return ' + value + ' }\n')
  const spec = (body, mode='') => write(file, `
    import test from 'node:test'
    import assert from 'node:assert/strict'
    import { db } from '../../src/level.ts'
    test${mode}('половина амплитуды', () => { ${body} })
  `)
  const run = (phase, ok, key=id) => {
    const args = phase==='red' ? [file] : []
    const r = spawnSync(process.execPath,[tool,phase,key,...args],{cwd,env,encoding:'utf8'})
    assert.equal(r.status,ok?0:1, r.stdout + r.stderr)
  }
  write('package.json','{"type":"module"}')
  implement('0')
  spec("assert.equal(Number(db(0.5).toFixed(4)), -6.0206, 'M01-half')")
  return {run, spec, implement, read: p=>JSON.parse(readFileSync(join(cwd,p),'utf8'))}
}
test('RED → GREEN → REFACTOR на реальном расчёте дБ', t=>{
  const {run, implement, read} = example(t)
  run('green',false)
  run('red',true)
  run('green',false)
  implement('20 * Math.log10(a)')
  run('green',true)
  implement('Math.log10(a) * 20')
  run('refactor',true)
  const proof=read('evidence/M01-half.json')
  assert.deepEqual(proof.steps.map(s=>s.phase), ['red','green','refactor'])
  run('red',false)
})
test('RED отклоняет зелёный тест, пропуск, синтаксическую ошибку, чужую ошибку и отсутствие правки', t=>{
  const {run,spec}=example(t)
  run('red',false,'M01-other')
  spec("assert.ok(true,'M01-half')")
  run('red',false)
  spec("assert.fail('M01-half')", '.skip')
  run('red',false)
  spec("throw new Error('M01-half')")
  run('red',false)
  spec("void import('", "")
  run('red',false,'M01-syntax')
  spec("assert.fail('M01-half')","")
  run('red',true)
  run('green',false)
})
test('ослабление теста после RED не засчитывается', t=>{
  const {run,spec,implement}=example(t)
  run('red',true)
  implement('1')
  spec("assert.equal(db(0.5), 1, 'M01-half')")
  run('green',false)
})
test('в одном каталоге одновременно активен только один RED', t=>{
  const {run,spec}=example(t)
  run('red',true)
  spec("assert.equal(db(0.5), -6.0206, 'M01-other')")
  run('red',false,'M01-other')
})

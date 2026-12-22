import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function check(value, message) {
  if (!value) throw new Error(message)
}
export function files(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const p = dir + '/' + entry.name
    if(entry.isDirectory()) return files(p)
    return entry.isFile() ? [p] : []
  }).sort()
}
export const digest = data => createHash('sha256').update(data).digest('hex')
const tree = dir => digest(JSON.stringify(files(dir).map(p=>[p,digest(readFileSync(p))])))
export const validID = /^(?:M\d{2}|BUG\d{3,})-[a-z0-9]+(?:-[a-z0-9]+)*$/
export const testFile = /^tests\/(unit|integration|e2e)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.test\.(?:ts|mjs)$/
export function runTests(paths, redId) {
  check(paths.length>0, 'Нет тестов')
  const result = spawnSync(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap',...paths],{
    encoding:'utf8',timeout:300000,maxBuffer:16000000,
    env:{...process.env,NO_COLOR:'1',FORCE_COLOR:'0'}
  })
  const log = (result.stdout||'').replaceAll('\r','')
  process.stdout.write(log)
  process.stderr.write(result.stderr||'')
  if(result.error) throw result.error
  const count = key=>Number(log.match(new RegExp('^# '+key+' (\\d+)$','m'))?.[1])
  const total = count('tests')
  check(total>0 && ['skipped','todo','cancelled'].every(k=>count(k)===0),'Пустой, пропущенный или прерванный прогон')
  if(redId){
    const failure = log.split(/^not ok \d+ - .*$/m)
    const details = failure[1]?.split(/^  \.\.\.$/m)[0] || ''
    const message = details.split(/\n  error: /)[1]?.split(/\n  [a-zA-Z]+: /)[0] || ''
    check(result.status===1 && count('fail')===1 && failure.length===2 &&
      /\n  code: 'ERR_ASSERTION'/.test(details) && message.match(new RegExp('(?:^|[\\s\'"])'+redId+'(?:$|[\\s\'":])')),
      'RED требует одно падение assert с ID в сообщении. Проверь причину вручную')
    console.log('RED принят. Проверь actual и expected выше')
  }else{
    check(result.status===0 && count('fail')===0 && count('pass')===total,'Ожидался полный зелёный прогон')
  }
  return total
}
function main() {
  const [phase,id,file,...rest]=process.argv.slice(2)
  check(validID.test(id) && ['red','green','refactor'].includes(phase) && !rest.length &&
    (phase==='red'?testFile.test(file):!file),'Пример: node tools/tdd.mjs red M01-half tests/unit/peak.test.ts')
  const active='.tdd/active.json', final='evidence/'+id+'.json'
  check(!existsSync(final),'Цикл уже закрыт')
  const state = phase==='red' ? {id,file,steps:[]} : JSON.parse(readFileSync(active,'utf8'))
  check(state.id===id && testFile.test(state.file),'Неверный журнал')
  check(phase==='red'?!existsSync(active):state.steps.length===(phase==='green'?1:2),'Нарушена очередь шагов или уже открыт другой цикл')
  const testHash=tree('tests'), srcHash=tree('src')
  if(phase!=='red') {
    check(testHash===state.steps[0].testHash,'Тесты изменены после RED')
    check(srcHash!==state.steps[0].srcHash,'Нет изменения src после RED')
  }
  const total=runTests([state.file], phase==='red'?id:null)
  check(testHash===tree('tests') && srcHash===tree('src'),'Файлы изменились во время прогона')
  check(!state.steps.length || total===state.steps[0].total,'Изменилось число тестов')
  state.steps.push({phase,utc:new Date().toISOString(),total,testHash,srcHash})
  const done=phase==='refactor'
  mkdirSync(done?'evidence':'.tdd',{recursive:true})
  writeFileSync(done?final:active,JSON.stringify(state,null,2)+'\n',{flag:phase==='green'?'w':'wx'})
  if(done) unlinkSync(active)
  console.log(phase.toUpperCase(),id,done?final:active)
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try{main()}catch(e){console.error(e.message);process.exitCode=1}
}

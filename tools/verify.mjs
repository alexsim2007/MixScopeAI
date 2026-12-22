import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { check, files, validID, testFile, runTests } from './tdd.mjs'
const read = p=>readFileSync(p,'utf8')
function proofs() {
  const list=files('evidence').filter(p=>p.endsWith('.json'))
  for (const p of list) {
    const {id,file,steps}=JSON.parse(read(p))
    check(validID.test(id)&&p==='evidence/'+id+'.json'&&testFile.test(file)&&Array.isArray(steps),p)
    check(steps.map(s=>s.phase).join(',')==='red,green,refactor','Порядок фаз '+p)
    for (const [i,s] of steps.entries()){
      check(s.total>0 && s.total===steps[0].total && /^[0-9a-f]{64}$/.test(s.srcHash) &&
        /^[0-9a-f]{64}$/.test(s.testHash) && s.testHash===steps[0].testHash &&
        (!i || s.srcHash!==steps[0].srcHash) && Number.isFinite(Date.parse(s.utc)) &&
        (!i || Date.parse(s.utc)>=Date.parse(steps[i-1].utc)), 'Проверь данные '+p)
    }
  }
  return list
}
function changes(list) {
  const base=process.env.MIX_BASE
  if(!base) return
  check(/^[0-9a-f]{40}$/.test(base),'Некорректная база сравнения')
  const diff=filter=>execFileSync('git',['diff','--no-renames','--name-only','--diff-filter='+filter,base,'HEAD','--'],{encoding:'utf8'}).split('\n')
  const changed=diff('ACDMRT')
  check(!diff('MDT').some(p=>p.startsWith('evidence/')&&p.endsWith('.json')),'Изменена история TDD')
  if(!changed.some(p=>p.startsWith('src/'))) return
  const fresh=diff('A').filter(p=>list.includes(p))
  check(fresh.length>0,'Изменения src требуют нового журнала TDD')
  for(const p of fresh) {
    const {file,id}=JSON.parse(read(p))
    check(changed.includes(file)&&read(file).includes(id),'Нет изменённого теста с ID '+id)
  }
}
function main() {
  check(Number(process.versions.node.split('.')[0])===24,'Используй Node.js 24.x')
  const kit=process.argv[2]==='--kit'
  check(process.argv.length===(kit?3:2),'Допускается только --kit')
  runTests(files('tests/kit').filter(p=>p.endsWith('.test.mjs')))
  const list=proofs()
  changes(list)
  if(kit) { console.log('KIT OK. Приложение не проверялось.');return }
  check(!files('.tdd').length,'Заверши активный цикл')
  check(existsSync('package-lock.json')&&existsSync('package.json'),'Нет проекта. Начни с M00')
  const pkg=JSON.parse(read('package.json'))
  check(pkg.type==='module'&&['lint','typecheck','build'].every(k=>pkg.scripts?.[k]),'Проверь type и scripts')
  const paths=files('tests').filter(p=>!p.startsWith('tests/kit/')&&/\.test\./.test(p))
  check(paths.every(p=>testFile.test(p)),'Неверный путь теста')
  if(files('src').length){
    check(list.length>0&&paths.length>0,'Нет тестов или журналов TDD')
  }
  for(const k of ['lint','typecheck','build']){
    execFileSync(process.platform==='win32'?'npm.cmd':'npm',['run',k],{stdio:'inherit',shell:process.platform==='win32'})
  }
  if(paths.length) runTests(paths)
  else console.log('Только инфраструктура M00. Тестов продукта пока нет.')
  console.log('Проверено тестовых файлов приложения:',paths.length)
}
try {main()} catch (e) {console.error(e.message);process.exitCode=1}

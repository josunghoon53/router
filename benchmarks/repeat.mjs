import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const [framework,variant]=process.argv.slice(2)
const files = {
  solid: ['scenarios/error-paths/solid/memory.bench.ts','scenarios/request-churn/solid/memory.bench.ts'],
  react: ['react/speed.nested-matches-16.bench.ts','react/speed.nested-outlets-16.bench.ts','scenarios/streaming/react/speed.split-close.bench.ts'],
  vue: ['scenarios/link-churn/vue/speed.bench.ts']
}[framework]
const targets = framework === 'react' ? ['bench.ts', ...files] : framework === 'vue' ? [...files,'scenarios/link-churn/vue/vite.config.ts'] : files
const sources = targets.map(file => [file, readFileSync(file, 'utf8')])
for(let i=1;i<=6;i++){
 const profiles=framework==='vue'?['stock','minor','cache']:i<=2?['check','extra']:['check']
 if(i%2===0){profiles.reverse()}
 for(const profile of profiles){
   const id=variant+'-'+profile+i
   for(const [file,source] of sources){
     let text=source.replace(/test\('([^']+)'/, "test('$1 " + id + "'")
     if(profile==='extra'){
       if(framework==='solid'){
         text=text.replace('workload.run).run(', 'async () => { const held = Buffer.alloc(32768, 1); await workload.run(); if(held[0]!==1){throw Error("lost buffer")} }).run(')
       }else if(file.includes('split-close')){
         text=text.replace('length: 64','length: 128').replace('.repeat(64)','.repeat(128)')
       }else if(file.includes('nested-')){
         text=text.replace(', 16)',', 32)')
       }
     }
     if(file.endsWith('vite.config.ts') && profile!=='stock'){
       const flag=profile==='minor'?'--minor-ms':'--no-flush-bytecode'
       text=text.replace('execArgv: cpuSimulationExecArgv()', "execArgv: [...cpuSimulationExecArgv(), '"+flag+"']")
     }
     if(text===source && !(file.endsWith('vite.config.ts')&&profile==='stock') && !(framework==='react'&&file!=='bench.ts'&&profile!=='extra')){throw Error(file+' not changed')}
     writeFileSync(file,text)
   }
   console.log('repeat',id)
   execFileSync('./node_modules/.bin/vitest',['bench','--run','--mode','benchmark','--config','./vitest.'+framework+'.config.ts','--no-file-parallelism',...files],{stdio:'inherit'})
 }
}

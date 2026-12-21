import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
const [framework,variant]=process.argv.slice(2)
const react=framework==='react'
const files=react?['react/speed.nested-matches-16.bench.ts','react/speed.nested-outlets-16.bench.ts','scenarios/streaming/react/speed.split-close.bench.ts']:['scenarios/link-churn/vue/speed.bench.ts']
const targets=react?['bench.ts','react/nested-layouts.tsx',files[2],'react/vite.config.ts','scenarios/streaming/react/vite.config.ts']:[files[0],'scenarios/link-churn/vue/vite.config.ts']
const sources=targets.map(f=>[f,readFileSync(f,'utf8')])
for(let i=1;i<=6;i++){
 const profiles=react?['minor','turns']:i<=2?['minor','extra','stock']:['minor','stock']
 if(i%2===0){profiles.reverse()}
 for(const profile of profiles){
   const id=variant+'-'+profile+i
   for(const [file,source] of sources){
     let text=source.replace(/test\('([^']+)'/, "test('$1 " + id + "'")
     if(file.endsWith('vite.config.ts') && (profile==='turns'||profile==='stock')){
       text=text.replace("cpuSimulationExecArgv('--minor-ms')","cpuSimulationExecArgv()")
       if(text===source){throw Error('unchanged config '+file)}
     }
     if(profile==='turns' && (file.includes('nested-layouts')||file.includes('split-close'))){
       text='import { setImmediate } from "node:timers/promises"\n'+text.replace('async beforeEach() {','async beforeEach() { await setImmediate();')
       if(!text.includes('await setImmediate()')){throw Error(file)}
     }
     if(profile==='extra'){
       text=text.replace('i < ticksPerIteration;', 'i < ticksPerIteration * 2;')
       if(file===files[0] && !text.includes('ticksPerIteration * 2')){throw Error(file)}
     }
     writeFileSync(file,text)
   }
   console.log('repeat',id)
   execFileSync('./node_modules/.bin/vitest',['bench','--run','--mode','benchmark','--config','./vitest.'+framework+'.config.ts','--no-file-parallelism',...files],{stdio:'inherit'})
 }
}

import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
const [framework,variant]=process.argv.slice(2)
const files=['react/speed.nested-matches-16.bench.ts','react/speed.nested-outlets-16.bench.ts','scenarios/streaming/react/speed.split-close.bench.ts']
const targets=['bench.ts',...files]
const sources=targets.map(f=>[f,readFileSync(f,'utf8')])
for(let i=1;i<=8;i++){
 const profile=i<=6?'check':'extra'
 const id=variant+'-'+profile+i
 for(const [file,source] of sources){
   let text=source.replace(/test\('([^']+)'/, "test('$1 " + id + "'")
   if(profile==='extra'){
     if(file.includes('split-close')){
       text=text.replace('length: 64','length: 128').replace('.repeat(64)','.repeat(128)')
     }else if(file.includes('nested-')){
       text=text.replace(', 16)',', 32)')
     }
     if(text===source){throw Error('missing extra control '+file)}
   }
   writeFileSync(file,text)
 }
 console.log('repeat',id)
 execFileSync('./node_modules/.bin/vitest',['bench','--run','--mode','benchmark','--config','./vitest.'+framework+'.config.ts','--no-file-parallelism',...files],{stdio:'inherit'})
}

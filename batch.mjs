import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs'
const [file, flag] = process.argv.slice(2)
const jobs = JSON.parse(readFileSync(file,'utf8'))
const seen = new Set()
if (!Array.isArray(jobs) || !jobs.length) throw Error('Expected nonempty array')
for (const {id,prompt} of jobs) {
  if (typeof id !== 'string' || !/^[a-z0-9_-]{1,80}$/.test(id) || seen.has(id)
    || typeof prompt !== 'string' || !prompt.trim()) throw Error('Invalid or duplicate job')
  seen.add(id)
}
const {OPENAI_API_KEY:key, OPENAI_IMAGE_MODEL:model} = process.env
if (flag === '--run' && (!key || !model)) throw Error('Set OPENAI_API_KEY and OPENAI_IMAGE_MODEL')
for (const {id,prompt} of jobs) {
  const path = 'generated/'+id+'.png'
  if (existsSync(path)) { console.log('Skip',id); continue }
  if (flag !== '--run') { console.log('Ready',id); continue }
  mkdirSync('generated',{recursive:true})
  const response = await fetch('https://api.openai.com/v1/images/generations',{
    method:'POST', headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,prompt,n:1,output_format:'png'}),signal:AbortSignal.timeout(300000)
  })
  if (!response.ok) throw Error(id+' HTTP '+response.status)
  const bytes = Buffer.from((await response.json()).data[0].b64_json,'base64')
  if (bytes.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') throw Error('Invalid PNG '+id)
  writeFileSync(path,bytes,{flag:'wx'})
  console.log('Saved',path)
}

import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import './config.js'
import {previewEnv} from './preview.js'
import worker from './worker/index.js'
if(process.getBuiltinModule('fs').existsSync('.env')) process.loadEnvFile()
const env=previewEnv(globalThis.REEPD_SUPABASE)
if(process.env.OPENROUTER_API_KEY){
 env.OPENROUTER_API_KEY=process.env.OPENROUTER_API_KEY
 if(process.env.SUPABASE_SECRET_KEY)env.SUPABASE_SECRET_KEY=process.env.SUPABASE_SECRET_KEY
 else env.localUsage=env.preview
 delete env.preview
 delete env.AI
}
env.TAVILY_API_KEY=process.env.TAVILY_API_KEY
const files={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/style.css':'style.css',
 '/reepd-icon.svg':'reepd-icon.svg','/manifest.webmanifest':'manifest.webmanifest','/night.webp':'night.webp','/config.js':'config.js',
 '/themes.js':'themes.js','/voice.js':'voice.js','/auth-otp.js':'auth-otp.js','/auth-otp.css':'auth-otp.css',
 '/ban-screen.js':'ban-screen.js','/model-easter-egg.js':'model-easter-egg.js','/games.html':'games.html','/chess.js':'chess.js'}
const types={html:'text/html',css:'text/css',js:'text/javascript',webmanifest:'application/manifest+json',svg:'image/svg+xml',webp:'image/webp'}
createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,'http://localhost:3000')
   if(url.pathname.startsWith('/api/')){
     const request=new Request('http://localhost:3000'+url.pathname.slice(4),{method:req.method,headers:req.headers,
       body:req.method==='POST'?req:undefined,duplex:'half'})
     const result=await worker.fetch(request,env)
     res.writeHead(result.status,Object.fromEntries(result.headers))
     return res.end(Buffer.from(await result.arrayBuffer()))
   }
   const path=Object.hasOwn(files,url.pathname)&&files[url.pathname]
   if(!path) return res.writeHead(404).end()
   let content=await readFile(path)
   if(path==='config.js' && globalThis.REEPD_API==='/api')content+='\nglobalThis.REEPD_PREVIEW='+!!env.preview+';globalThis.REEPD_LOCAL_USAGE='+!!env.localUsage+';'
   res.writeHead(200,{'Content-Type':types[path.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-store'})
   res.end(content)
 } catch{res.writeHead(500).end()}
}).listen(3000,'127.0.0.1',()=>console.log('http://127.0.0.1:3000'))

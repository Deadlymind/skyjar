// Check the actual response bytes at every URL the worker needs, before
// starting a browser. Never leave loopback, even if a host entry is missing.
import {get as http} from 'node:http'
import {get as https} from 'node:https'
import {readFileSync} from 'node:fs'

const localPort=Number(process.argv[2])
const host='skyjar.deadlymind.com'
const origin=localPort?'http://127.0.0.1:'+localPort:'https://'+host
const options=localPort?{}:{hostname:'127.0.0.1',servername:host,headers:{Host:host},rejectUnauthorized:false}
const read=file=>readFileSync(new URL((localPort?'../':'../site/')+file,import.meta.url))
const files=JSON.parse(read('sw.js').toString().match(/^const files=(.+);$/m)[1])
const routes=new Map([
  ['/','index.html'],['/?look=new','_new/index.html'],
  ['/404.html','404.html'],['/404.html?look=new','_new/404.html'],
  ...['/sw.js',...files].map(path=>[path,path.slice(1)])
])
for(const [path,file] of routes){
  const url=origin+path
  try{
    const response=await new Promise((resolve,reject)=>{
      const request=(localPort?http:https)(url,options,resolve).on('error',reject)
      request.setTimeout(10000,()=>request.destroy(Error('timeout')))
    })
    const chunks=[]
    for await (const chunk of response)chunks.push(chunk)
    const body=Buffer.concat(chunks)
    if(response.statusCode!==200 || !body.equals(read(file))){
      throw Error('HTTP '+response.statusCode+' '+response.headers['content-type']+' '+body.length+' bytes, expected '+file)
    }
  }catch(error){
    console.error(url,error.message)
    process.exitCode=1
  }
}
if(!process.exitCode) console.log(origin,routes.size,'worker and offline URLs returned the expected files')

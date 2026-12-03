import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {executeWorkflow,validateWorkflow,starterNodes,starterEdges,sampleIncidents,EXAMPLES} from './engine.js';
import {randomUUID} from 'node:crypto';

const app=express();
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PORT=Number(process.env.PORT||3001);
const STORE=path.join(ROOT,'data','workflow.json');
const runs=new Map();
const streams=new Map();
app.use(express.json({limit:'600kb'}));

async function getWorkflow(){try {const v=JSON.parse(await fs.readFile(STORE,'utf8')); validateWorkflow(v.nodes,v.edges);return v;}catch{return {nodes:starterNodes,edges:starterEdges};}}
app.get('/api/health',(_,res)=>res.json({ok:true,app:'SENTINEL',engine:'Node.js',mode:'local-ml'}));
app.get('/api/samples',(_,res)=>res.json(sampleIncidents));
app.get('/api/model',(_,res)=>res.json({type:'Multinomial Naive Bayes',examples:Object.values(EXAMPLES).reduce((s,v)=>s+v.length,0),labels:Object.keys(EXAMPLES),scope:'Educational demonstration; not production incident classification'}));
app.get('/api/workflow',async(_,res)=>res.json(await getWorkflow()));
app.put('/api/workflow',async(req,res)=>{try{const {nodes,edges}=req.body;validateWorkflow(nodes,edges);await fs.mkdir(path.dirname(STORE),{recursive:true});await fs.writeFile(STORE,JSON.stringify({nodes,edges},null,2));res.json({ok:true,nodes:nodes.length,edges:edges.length});}catch(e){res.status(400).json({error:e.message});}});
app.get('/api/runs',(_,res)=>res.json([...runs.values()].reverse().slice(0,12).map(({id,createdAt,status,input,result,error})=>({id,createdAt,status,input:input.slice(0,70),category:result?.classification?.label??null,error}))));
app.get('/api/runs/:id',(req,res)=>{const run=runs.get(req.params.id);if(!run)return res.status(404).json({error:'Run not found'});res.json(run);});
app.get('/api/runs/:id/events',(req,res)=>{
 const run=runs.get(req.params.id);if(!run)return res.status(404).json({error:'Run not found'});
 res.setHeader('Content-Type','text/event-stream');res.setHeader('Cache-Control','no-cache');res.setHeader('Connection','keep-alive');res.flushHeaders?.();
 const send=(name,data)=>res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
 send('snapshot',run);
 if(run.status!=='running'){send('complete',run);res.end();return;}
 const listeners=streams.get(run.id)??new Set();listeners.add(send);streams.set(run.id,listeners);
 req.on('close',()=>{listeners.delete(send);});
});
function broadcast(id,name,payload){for(const send of streams.get(id)??[])send(name,payload);}
app.post('/api/runs',async(req,res)=>{
 try {
  const {input,nodes,edges}=req.body;
  if(typeof input!=='string'||input.trim().length===0||input.length>4000) throw new Error('Enter a scenario between 1 and 4000 characters.');
  validateWorkflow(nodes,edges);
  const id=randomUUID().slice(0,8);
  const run={id,createdAt:new Date().toISOString(),status:'running',input,logs:[],result:null,error:null};
  runs.set(id,run); if(runs.size>50)runs.delete(runs.keys().next().value);
  res.status(202).json({id,status:'running'});
  const ollamaGenerator=async(text,prompt)=>{
    const base=process.env.OLLAMA_URL;
    if(!base)throw new Error('OLLAMA_URL is missing. Set it and start Ollama to use an LLM node.');
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
    try{
      const reply=await fetch(`${base.replace(/\/$/,'')}/api/generate`,{method:'POST',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({model:process.env.OLLAMA_MODEL||'llama3.2',prompt:`${prompt||'Create a short operations brief.'}\n\nScenario:\n${text}`,stream:false})});
      if(!reply.ok)throw new Error(`Ollama returned HTTP ${reply.status}`);
      const payload=await reply.json();return payload.response;
    }finally{clearTimeout(timer);}
  };
  executeWorkflow({nodes,edges,input,onEvent:event=>{run.logs.push(event);broadcast(id,'step',event);},delay:380,generateLLM:ollamaGenerator})
   .then(result=>{run.result=result;run.status='complete';broadcast(id,'complete',run);})
   .catch(error=>{run.status='error';run.error=error.message;broadcast(id,'complete',run);});
 }catch(e){res.status(400).json({error:e.message});}
});
if(process.env.NODE_ENV==='production'){
 app.use(express.static(path.join(ROOT,'dist')));
 app.get('*',(req,res)=>res.sendFile(path.join(ROOT,'dist','index.html')));
}
app.listen(PORT,()=>console.log(`SENTINEL API http://localhost:${PORT}`));

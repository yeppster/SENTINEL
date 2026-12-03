import React, {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ReactFlow,ReactFlowProvider,Background,BackgroundVariant,Controls,MiniMap,Handle,Position,addEdge,useNodesState,useEdgesState,useReactFlow} from '@xyflow/react';
import {Activity,ArrowDownToLine,ArrowRight,BrainCircuit,Check,CheckCircle2,ChevronDown,ChevronRight,CircleDot,Command,Copy,FileCheck2,FileInput,FileOutput,GitBranch,GripVertical,Info,Layers3,LockKeyhole,Menu,MoreHorizontal,Play,Plus,Radio,RefreshCcw,RotateCcw,Save,Search,Settings2,ShieldAlert,ShieldCheck,Sparkles,Terminal,Trash2,Workflow,X,Zap} from 'lucide-react';
import {starterNodes,starterEdges,sampleIncidents} from '../server/engine.js';

const MODULES=[
 {type:'trigger',name:'Input',desc:'Start with a scenario',color:'teal',icon:FileInput},
 {type:'classifier',name:'ML Classifier',desc:'Local Naive Bayes model',color:'purple',icon:BrainCircuit},
 {type:'router',name:'Condition',desc:'Branch by classification',color:'amber',icon:GitBranch},
 {type:'action',name:'Playbook',desc:'Generate response steps',color:'blue',icon:Layers3},
 {type:'llm',name:'Local LLM',desc:'Optional Ollama connection',color:'pink',icon:Sparkles},
 {type:'output',name:'Output',desc:'Return execution report',color:'green',icon:FileOutput},
];
const COLOR={trigger:'#4de4c2',classifier:'#ba9afb',router:'#f0b86a',action:'#78bafc',llm:'#fb9bca',output:'#8fe7a7'};
const NODE_ICONS={trigger:FileInput,classifier:BrainCircuit,router:GitBranch,action:Layers3,llm:Sparkles,output:FileOutput};
const initialInput=sampleIncidents[0].text;
const textDate=time=>time?new Date(time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'}):'--:--';

function WorkflowNode({type,data,selected}){
 const Icon=NODE_ICONS[type]??CircleDot;
 const status=data.execState;
 return <div className={`flow-card ${selected?'selected':''} ${status?'node-'+status:''}`} style={{'--nodecolor':COLOR[type]??'#a0b4c6'}}>
  {type!=='trigger'&&<Handle id="in" type="target" position={Position.Left} className="socket"/>}
  <div className="flow-card-top"><span className="module-icon"><Icon size={16}/></span><span className="node-category">{data.detail??type.toUpperCase()}</span><span className="status-led"/></div>
  <div className="flow-card-title">{data.label}</div>
  <div className="flow-card-subtitle">{data.description??'Configure in the inspector'}</div>
  <div className="flow-card-bottom"><span>{status==='running'?'Executing':status==='done'?'Complete':'Ready'}</span><span className="node-id">{data._displayId??'NODE'}</span></div>
  {type==='router'?<><Handle id="security" type="source" position={Position.Right} className="socket socket-route socket-high" style={{top:'43%'}}/><Handle id="other" type="source" position={Position.Right} className="socket socket-route socket-low" style={{top:'72%'}}/><span className="route-tip security">S</span><span className="route-tip other">O</span></>:type!=='output'&&<Handle id="out" type="source" position={Position.Right} className="socket"/>}
 </div>;
}
const nodeTypes={trigger:WorkflowNode,classifier:WorkflowNode,router:WorkflowNode,action:WorkflowNode,llm:WorkflowNode,output:WorkflowNode};

function Brand(){return <div className="brand"><div className="brand-mark"><Activity size={23} strokeWidth={2.6}/></div><div className="brand-type"><span>SENTINEL</span><small>AI WORKFLOW STUDIO</small></div></div>;}
function Label({children,after}){return <div className="section-label"><span>{children}</span>{after}</div>;}

function Studio(){
 const [nodes,setNodes,onNodesChange]=useNodesState(starterNodes);
 const [edges,setEdges,onEdgesChange]=useEdgesState(starterEdges);
 const {screenToFlowPosition,fitView}=useReactFlow();
 const [activeId,setActiveId]=useState('model');
 const [scenario,setScenario]=useState(initialInput);
 const [selectedSample,setSelectedSample]=useState(0);
 const [activeTab,setActiveTab]=useState('inspector');
 const [rightOpen,setRightOpen]=useState(true);
 const [sidebarOpen,setSidebarOpen]=useState(true);
 const [consoleOpen,setConsoleOpen]=useState(true);
 const [runStatus,setRunStatus]=useState('idle');
 const [stepStates,setStepStates]=useState({});
 const [logs,setLogs]=useState([]);
 const [result,setResult]=useState(null);
 const [toast,setToast]=useState(null);
 const [apiOnline,setApiOnline]=useState(null);
 const [modelData,setModelData]=useState(null);
 const [history,setHistory]=useState([]);
 const eventStream=useRef(null);
 const notify=(message,kind='success')=>{setToast({message,kind});setTimeout(()=>setToast(null),3600);};
 const refreshHistory=async()=>{try{const r=await fetch('/api/runs'); if(r.ok)setHistory(await r.json());}catch{}};
 useEffect(()=>{
  let cancelled=false;
  Promise.all([fetch('/api/health'),fetch('/api/workflow'),fetch('/api/model')]).then(async([health,workflow,model])=>{
   if(cancelled)return;
   setApiOnline(health.ok);
   if(workflow.ok){const saved=await workflow.json();setNodes(saved.nodes);setEdges(saved.edges);}
   if(model.ok)setModelData(await model.json());
  }).catch(()=>{if(!cancelled)setApiOnline(false);});
  refreshHistory();
  return()=>{cancelled=true;eventStream.current?.close();};
 },[]);
 const activeNode=nodes.find(n=>n.id===activeId);
 const decoratedNodes=useMemo(()=>nodes.map((n,i)=>({...n,data:{...n.data,execState:stepStates[n.id],_displayId:`${String(i+1).padStart(2,'0')}`}})),[nodes,stepStates]);
 const onConnect=useCallback(connection=>setEdges(eds=>addEdge({...connection,animated:true,type:'smoothstep'},eds)),[setEdges]);
 const addNode=useCallback((type,position)=>{
  if(type==='trigger'&&nodes.some(n=>n.type==='trigger')){notify('Only one Input node is supported.','warning');return;}
  const chosen=MODULES.find(m=>m.type===type);
  const id=`${type}-${Date.now().toString(36)}`;
  setNodes(ns=>[...ns,{id,type,position:position??{x:250+Math.random()*220,y:90+Math.random()*280},data:{label:chosen.name,detail:type==='llm'?'OLLAMA':chosen.name.toUpperCase(),description:chosen.desc,...(type==='llm'?{prompt:'Create a clear operations brief with next steps.'}:{})}}]);
  setActiveId(id);setActiveTab('inspector');notify(`${chosen.name} added. Connect its handles.`);
 },[nodes,setNodes]);
 const onDragStart=(event,type)=>{event.dataTransfer.setData('application/sentinel-node',type);event.dataTransfer.effectAllowed='move';};
 const onDrop=useCallback(e=>{e.preventDefault();const type=e.dataTransfer.getData('application/sentinel-node');if(type)addNode(type,screenToFlowPosition({x:e.clientX,y:e.clientY}));},[addNode,screenToFlowPosition]);
 const onDragOver=e=>{e.preventDefault();e.dataTransfer.dropEffect='move';};
 const patchNode=changes=>setNodes(ns=>ns.map(n=>n.id===activeId?{...n,data:{...n.data,...changes}}:n));
 const deleteNode=()=>{
  if(!activeNode||activeNode.type==='trigger'){notify('Keep one Input node in the workflow.','warning');return;}
  setNodes(ns=>ns.filter(n=>n.id!==activeId));setEdges(es=>es.filter(e=>e.source!==activeId&&e.target!==activeId));setActiveId('source');notify('Module removed.');
 };
 const reset=()=>{if(runStatus==='running'){notify('Finish this run before resetting.','warning');return;}setNodes(starterNodes);setEdges(starterEdges);setActiveId('model');setStepStates({});setLogs([]);setResult(null);notify('Starter flow restored. Save to persist.');setTimeout(()=>fitView({padding:.18,duration:400}),100);};
 const save=async()=>{try{const r=await fetch('/api/workflow',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({nodes,edges})});const data=await r.json();if(!r.ok)throw new Error(data.error);notify('Workflow saved to the server.');}catch(e){notify(e.message??'Unable to save workflow','warning');}};
 const exportJSON=()=>{const blob=new Blob([JSON.stringify({nodes,edges},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='sentinel-workflow.json';a.click();URL.revokeObjectURL(url);notify('Workflow exported.');};
 const run=async()=>{
  if(runStatus==='running')return;
  eventStream.current?.close();setRunStatus('running');setResult(null);setLogs([]);setStepStates({});setConsoleOpen(true);
  try{
   const r=await fetch('/api/runs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input:scenario,nodes,edges})});
   const payload=await r.json();if(!r.ok)throw new Error(payload.error);
   const es=new EventSource(`/api/runs/${payload.id}/events`);eventStream.current=es;
   es.addEventListener('snapshot',event=>{const data=JSON.parse(event.data);if(data?.logs?.length){setLogs(data.logs);const states={};data.logs.forEach(log=>states[log.nodeId]=log.type==='node:start'?'running':'done');setStepStates(states);}});
   es.addEventListener('step',event=>{const entry=JSON.parse(event.data);setLogs(prev=>[...prev,entry]);setStepStates(prev=>({...prev,[entry.nodeId]:entry.type==='node:start'?'running':'done'}));});
   es.addEventListener('complete',event=>{const data=JSON.parse(event.data);setRunStatus(data.status);setResult(data.result);if(data.error)notify(data.error,'warning');else{notify('Scenario complete. Review the operator brief.');setActiveTab('report');}es.close();refreshHistory();});
   es.onerror=()=>{es.close();setRunStatus(s=>s==='running'?'error':s);notify('Connection interrupted. Check the API server.','warning');};
  }catch(e){setRunStatus('error');notify(e.message,'warning');}
 };
 const typeDesc={trigger:'Receives the input scenario from the operator.',classifier:'Classifies the incident with a small, real Naive Bayes text model trained on example descriptions.',router:'Sends security incidents through the upper path, and other incidents through the lower path.',action:'Creates a rules-based response playbook based on classification.',llm:'Calls a locally running Ollama model through the Express API. Configure OLLAMA_URL before running.',output:'Collects the final classification and playbook as a report.'};
 return <div className="application">
  <header className="topbar">
   <Brand/>
   <div className="top-center"><span className="crumb">WORKSPACE</span><ChevronRight size={14}/><span>Incident Response Pipeline</span><span className="version-tag">v1.0</span></div>
   <div className="top-actions"><span className={`backend-tag ${apiOnline?'alive':''}`}><i/>{apiOnline===null?'CONNECTING':apiOnline?'API ONLINE':'API OFFLINE'}</span><span className="divider-vertical"/><button className="icon-btn mobile-only" title="Toggle modules" onClick={()=>setSidebarOpen(v=>!v)}><Menu size={18}/></button><button className="ghost-btn" onClick={save}><Save size={15}/> <span className="desktop-label">Save flow</span></button><button className="primary-btn" disabled={runStatus==='running'} onClick={run}><Play size={15} fill="currentColor"/>{runStatus==='running'?'Executing…':'Run workflow'}<span className="shortcut">⌘ ↵</span></button></div>
  </header>
  <div className="work-area">
   {sidebarOpen&&<aside className="library-pane">
    <div className="sidebar-top"><Label after={<span className="sidebar-count">06</span>}>MODULE LIBRARY</Label><div className="library-intro">Build your pipeline</div><div className="library-desc">Drag modules onto the canvas or click to add.</div></div>
    <div className="library-list">{MODULES.map((module,i)=>{const Icon=module.icon;return <button type="button" key={module.type} draggable onDragStart={e=>onDragStart(e,module.type)} onClick={()=>addNode(module.type)} className="library-tile"><span className={`tile-icon ${module.color}`}><Icon size={19}/></span><span className="tile-text"><strong>{module.name}</strong><small>{module.desc}</small></span><Plus size={16} className="tile-add"/></button>;})}</div>
    <div className="sidebar-divider"/>
    <div className="library-bottom"><Label>QUICK ACTIONS</Label><button className="quick-action" onClick={reset}><RotateCcw size={15}/> Reset to starter flow</button><button className="quick-action" onClick={exportJSON}><ArrowDownToLine size={15}/> Export workflow JSON</button></div>
    <div className="sidebar-foot"><span className="online-dot"/> LOCAL DEVELOPMENT ENVIRONMENT <span>01</span></div>
   </aside>}
   <main className="central-column">
    <div className="canvas-titlebar"><div><div className="canvas-overline"><span className="pulse-circle"/> LIVE WORKSPACE <span className="slash">/</span> FLOW BUILDER</div><h1>Incident Response <span>Pipeline</span></h1><p>A visual AI workflow that classifies and routes incidents in real time.</p></div><div className="canvas-tools"><span className="graph-count">{nodes.length} MODULES <span>·</span> {edges.length} LINKS</span><button className="round-icon" onClick={()=>fitView({padding:.16,duration:450})} title="Fit graph to screen"><RefreshCcw size={16}/></button><button className="round-icon" onClick={()=>setRightOpen(v=>!v)} title="Toggle inspector"><Settings2 size={17}/></button></div></div>
    <div className="editor-space" onDrop={onDrop} onDragOver={onDragOver}>
     <div className="canvas-overlay-label"><span className="small-cross">+</span> VISUAL ENGINE <b>01</b></div>
     <ReactFlow nodes={decoratedNodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onNodeClick={(_,node)=>{setActiveId(node.id);setActiveTab('inspector');}} nodeTypes={nodeTypes} fitView fitViewOptions={{padding:.17}} minZoom={.45} maxZoom={1.65} proOptions={{hideAttribution:true}} defaultEdgeOptions={{type:'smoothstep',animated:true}} colorMode="dark" selectionOnDrag snapToGrid snapGrid={[12,12]}>
      <Background id="bg" variant={BackgroundVariant.Dots} gap={24} size={1.3} color="#344158"/>
      <Controls position="bottom-left" showInteractive={false}/>
      
      <MiniMap
        position="bottom-right"
        nodeColor={n => COLOR[n.type] ?? '#7788a0'}
        nodeStrokeWidth={2}
        style={{ width: 130, height: 70 }}
        pannable
        zoomable
      />


     </ReactFlow>
     <div className="canvas-hint"><GripVertical size={13}/> Drag canvas to pan <span>·</span> Scroll to zoom <span>·</span> Connect handles to route data</div>
    </div>
    <section className={`console ${consoleOpen?'':'collapsed'}`}>
     <button className="console-header" onClick={()=>setConsoleOpen(v=>!v)}><span><Terminal size={17}/> EXECUTION TRACE <i className="console-count">{String(logs.length).padStart(2,'0')}</i></span><span className="console-right"><span className={`run-indicator ${runStatus}`}>{runStatus==='running'?'PROCESSING':runStatus==='complete'?'COMPLETE':runStatus==='error'?'ERROR':'AWAITING RUN'}</span><ChevronDown size={17} style={{transform:consoleOpen?'rotate(0)':'rotate(-90deg)'}}/></span></button>
     {consoleOpen&&<div className="console-rows">{logs.length===0?<div className="console-placeholder"><span>›</span> Workflow ready. Run a scenario to view execution events.</div>:logs.slice(-8).map((log,i)=><div className="console-row" key={`${log.nodeId}-${i}`}><span className="console-time">{textDate(log.at)}</span><span className={`console-symbol ${log.type==='node:complete'?'passed':'progress'}`}>{log.type==='node:complete'?<Check size={12}/>:<CircleDot size={12}/>}</span><span>{log.detail}</span><span className="console-event">{log.type==='node:complete'?'DONE':'START'}</span></div>)}</div>}
    </section>
   </main>
   {rightOpen&&<aside className="inspector-pane">
     <div className="inspector-tabs"><button className={activeTab==='inspector'?'current':''} onClick={()=>setActiveTab('inspector')}><Settings2 size={15}/> INSPECTOR</button><button className={activeTab==='report'?'current':''} onClick={()=>setActiveTab('report')}><FileCheck2 size={15}/> REPORT {result?<i/>:null}</button></div>
     {activeTab==='inspector'?<div className="inspector-scroll">
      <Label>ACTIVE SELECTION</Label>
      {activeNode?<div className="selection-card"><div className="selection-head"><span className="selection-icon" style={{color:COLOR[activeNode.type]}}>{React.createElement(NODE_ICONS[activeNode.type],{size:20})}</span><span><strong>{activeNode.type.toUpperCase()}</strong><small>{activeNode.id}</small></span><span className="selection-active">SELECTED</span></div><label className="field-label" htmlFor="node-title">MODULE NAME</label><input className="dark-input" id="node-title" value={activeNode.data.label??''} onChange={e=>patchNode({label:e.target.value})}/><label className="field-label" htmlFor="node-desc">DESCRIPTION</label><textarea className="dark-input dark-textarea" id="node-desc" rows="2" value={activeNode.data.description??''} onChange={e=>patchNode({description:e.target.value})}/>{activeNode.type==='llm'&&<><label className="field-label" htmlFor="llm-prompt">LLM INSTRUCTIONS</label><textarea id="llm-prompt" className="dark-input dark-textarea" rows="3" value={activeNode.data.prompt??''} onChange={e=>patchNode({prompt:e.target.value})}/></>}<div className="module-explainer"><Info size={14}/><span>{typeDesc[activeNode.type]}</span></div><button className="delete-btn" disabled={activeNode.type==='trigger'} onClick={deleteNode}><Trash2 size={15}/> Remove module</button></div>:<div className="no-selection">Click a node to inspect it.</div>}
      <div className="inspector-divider"/>
      <Label>SCENARIO INPUT <span className="required-dot">●</span></Label>
      <p className="inspector-text">Choose a training scenario, or write your own.</p>
      <div className="sample-list">{sampleIncidents.map((sample,i)=><button onClick={()=>{setSelectedSample(i);setScenario(sample.text);}} key={sample.name} className={`sample ${selectedSample===i?'active':''}`}><span className="sample-radio"/><span>{sample.name}</span><ChevronRight size={14}/></button>)}</div>
      <label className="field-label" htmlFor="scenario-input">SCENARIO DESCRIPTION</label><textarea id="scenario-input" className="dark-input scenario-textarea" rows="5" value={scenario} onChange={e=>{setScenario(e.target.value);setSelectedSample(-1);}} placeholder="Describe an incident..."/>
      <div className="input-count">{scenario.length} / 4000 characters</div>
      <button className="wide-run" disabled={runStatus==='running'} onClick={run}><Play size={16} fill="currentColor"/> {runStatus==='running'?'Executing pipeline…':'Execute scenario'} <ArrowRight size={16}/></button>
      <div className="model-box"><div className="model-box-title"><BrainCircuit size={17}/> LOCAL ML ENGINE <span>ACTIVE</span></div><div className="model-grid"><div><strong>{modelData?.examples??24}</strong><small>TRAINING TEXTS</small></div><div><strong>{modelData?.labels?.length??3}</strong><small>CLASS LABELS</small></div></div><p>Educational Naive Bayes classifier. Add an Ollama module for actual local LLM generation.</p></div>
     </div>:<div className="inspector-scroll report-view">
      <Label>OPERATOR OUTPUT</Label>
      {result?<><div className="result-hero"><span className="result-kicker">CLASSIFICATION RESULT</span><h2>{result.classification?.label??'UNKNOWN'}</h2><div className="confidence-line"><span>Model confidence</span><strong>{Math.round(100*(result.classification?.confidence??0))}%</strong></div><div className="progress-track"><span style={{width:`${(result.classification?.confidence??0)*100}%`}}/></div><span className="result-disclaimer">Model confidence is not proof of accuracy.</span></div><Label>RESPONSE PLAYBOOK</Label>
<div className="priority-chip">
  Priority: {result.report?.priority}
</div>
<p className="result-summary">{result.report?.summary}</p><div className="steps-list">{result.report?.recommendedActions?.map((action,i)=><div className="step-item" key={i}><span>{String(i+1).padStart(2,'0')}</span><p>{action}</p></div>)}</div><div className="report-note"><ShieldCheck size={16}/><span>Demo guidance only. A human must review operational decisions.</span></div><button className="export-report" onClick={()=>{navigator.clipboard?.writeText(JSON.stringify(result,null,2));notify('Run results copied.');}}><Copy size={15}/> Copy run JSON</button></>:<div className="empty-report"><Radio size={28}/><strong>No run data yet</strong><p>Run the workflow to see model output, response steps, and the execution trace.</p><button onClick={()=>setActiveTab('inspector')}>Go to scenario input <ArrowRight size={14}/></button></div>}
      <div className="inspector-divider"/><Label>RECENT RUNS</Label>{history.length?history.slice(0,5).map(r=><div className="history-row" key={r.id}><span className={r.status==='complete'?'history-dot success':'history-dot'}/><span>{r.category??r.status.toUpperCase()}<small>{textDate(r.createdAt)}</small></span><small>{r.id}</small></div>):<p className="inspector-text">Runs for this session will appear here.</p>}
     </div>}
   </aside>}
  </div>
  {toast&&<div className={`toast ${toast.kind}`}><span>{toast.kind==='warning'?<ShieldAlert size={17}/>:<CheckCircle2 size={17}/>}</span>{toast.message}<button onClick={()=>setToast(null)}><X size={15}/></button></div>}
  <footer className="statusbar"><span><span className="online-dot"/> SYSTEM {apiOnline?'CONNECTED':'STANDBY'}</span><span><GitBranch size={13}/> {nodes.length} NODES / {edges.length} CONNECTIONS</span><span className="status-credit">SENTINEL STUDIO · EDUCATIONAL BUILD · v1.0</span></footer>
 </div>;
}
export default function App(){return <ReactFlowProvider><Studio/></ReactFlowProvider>;}

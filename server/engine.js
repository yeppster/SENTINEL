// SENTINEL: a small, inspectable workflow engine with a real (toy) Naive Bayes model.
// It does NOT pretend that deterministic response templates are a generative AI model.

export const EXAMPLES = {
  SECURITY: [
    'suspicious account login and repeated failed password attempts',
    'malware detected on workstation with unusual process activity',
    'unauthorized access to server and stolen credentials',
    'phishing email targeting employees with malicious link',
    'endpoint antivirus detected trojan file',
    'security alert for compromised credentials and intrusion',
    'unknown user accessed restricted internal system',
    'ransomware encrypted laptop files with high severity',
  ],
  NETWORK: [
    'network connection dropped and router stopped responding',
    'dns lookup failed with intermittent connectivity',
    'high latency and packet loss across office subnet',
    'gateway outage caused internet service interruption',
    'switch ports disconnected after a firmware update',
    'dhcp server failed to assign network addresses',
    'vpn tunnel disconnected and remote access unavailable',
    'firewall routing issue blocking normal traffic',
  ],
  ROUTINE: [
    'weekly training exercise scheduled for staff',
    'normal system status and all checks passed',
    'daily report completed with no known issues',
    'equipment inventory reviewed for maintenance planning',
    'training materials updated for next orientation',
    'meeting notes summarized and shared with team',
    'scheduled software patch installed successfully',
    'team requested documentation for routine workflow',
  ],
};
const tokenize = s => String(s ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
const labels = Object.keys(EXAMPLES);
const vocab = new Set();
const counts = {};
for (const label of labels) {
  const all = EXAMPLES[label].flatMap(tokenize);
  counts[label] = { terms: new Map(), total: all.length };
  for (const word of all) { vocab.add(word); counts[label].terms.set(word, (counts[label].terms.get(word) ?? 0) + 1); }
}

export function classifyText(input) {
  const words = tokenize(input);
  if (words.length === 0) throw new Error('Provide an incident description before running.');
  const scored = labels.map(label => {
    const c = counts[label];
    let logp = Math.log(EXAMPLES[label].length / labels.reduce((n,l) => n + EXAMPLES[l].length, 0));
    for (const word of words) logp += Math.log(((c.terms.get(word) ?? 0) + 1) / (c.total + vocab.size));
    return {label, logp};
  });
  const max = Math.max(...scored.map(s => s.logp));
  const exps = scored.map(s => Math.exp(s.logp - max));
  const total = exps.reduce((a,b) => a+b,0);
  const probabilities = scored.map((s,i) => ({ label:s.label, probability:Math.round(1000 * exps[i]/total)/1000 }));
  probabilities.sort((a,b) => b.probability-a.probability);
  const top = probabilities[0];
  return { label:top.label, confidence: top.probability, probabilities, model:'Multinomial Naive Bayes (24 training examples, local)' };
}

export const starterNodes = [
  { id:'source', type:'trigger', position:{x:40,y:210}, data:{label:'Incident intake',detail:'INPUT',description:'Operator enters a scenario'} },
  { id:'model', type:'classifier', position:{x:335,y:210}, data:{label:'Classify signal',detail:'LOCAL ML',description:'Multinomial Naive Bayes'} },
  { id:'decision', type:'router', position:{x:635,y:210}, data:{label:'Route by category',detail:'CONDITION',description:'Security vs other'} },
  { id:'sec', type:'action', position:{x:940,y:60}, data:{label:'Security playbook',detail:'RESPONSE',description:'Generate triage steps'} },
  { id:'ops', type:'action', position:{x:940,y:355}, data:{label:'Operations playbook',detail:'RESPONSE',description:'Generate diagnostic steps'} },
  { id:'final', type:'output', position:{x:1260,y:210}, data:{label:'Operator brief',detail:'OUTPUT',description:'Final report and audit trail'} },
];
export const starterEdges = [
  { id:'e1',source:'source',target:'model',animated:true },
  { id:'e2',source:'model',target:'decision',animated:true },
  { id:'e3',source:'decision',sourceHandle:'security',target:'sec',animated:true },
  { id:'e4',source:'decision',sourceHandle:'other',target:'ops',animated:true },
  { id:'e5',source:'sec',target:'final',animated:true },
  { id:'e6',source:'ops',target:'final',animated:true },
];

export const sampleIncidents = [
  { name:'Suspected credential leak',category:'SECURITY',text:'Multiple suspicious account login attempts appeared overnight. An unknown user accessed a restricted server and endpoint protection flagged malware.' },
  { name:'Network interruption',category:'NETWORK',text:'The office gateway stopped responding after a network change. VPN access is unavailable and users report packet loss and DNS lookup failures.' },
  { name:'Routine training exercise',category:'ROUTINE',text:'The team completed the scheduled training exercise. Equipment inventory and documentation were updated and normal system checks passed.' },
];

const VALID_TYPES = new Set(['trigger','classifier','router','action','output','llm']);
export function validateWorkflow(nodes,edges) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) throw new Error('Expected nodes and edges arrays.');
  if (nodes.length < 2 || nodes.length > 24 || edges.length > 48) throw new Error('Keep workflows between 2 and 24 nodes, and at most 48 connections.');
  const ids = new Set(nodes.map(n=>n.id));
  if (ids.size !== nodes.length) throw new Error('Duplicate node IDs are not allowed.');
  if (nodes.filter(n=>n.type==='trigger').length !== 1) throw new Error('A workflow needs exactly one Input node.');
  for (const n of nodes) if (!VALID_TYPES.has(n.type) || typeof n.id !== 'string') throw new Error(`Invalid node type or ID: ${n.id}`);
  for (const e of edges) if (!ids.has(e.source) || !ids.has(e.target)) throw new Error('A connection points to a missing node.');
  const adjacency = new Map(nodes.map(n=>[n.id,[]]));
  for (const e of edges) adjacency.get(e.source).push(e.target);
  const seen=new Set(), stack=new Set();
  function visit(id){
    if (stack.has(id)) throw new Error('Connections cannot contain a cycle.');
    if (seen.has(id)) return;
    stack.add(id);
    for(const target of adjacency.get(id)) visit(target);
    stack.delete(id); seen.add(id);
  }
  for(const id of ids) visit(id);
  return true;
}

export function assessPriority(input) {
  const text = String(input).toLowerCase();

  if (/ransomware|malware|stolen credentials|unauthorized access/.test(text)) {
    return 'HIGH';
  }

  if (/outage|packet loss|dns|vpn|gateway/.test(text)) {
    return 'MEDIUM';
  }

  return 'LOW';
}


export function responseFor(label, input) {
  const plans = {
    SECURITY:['Preserve relevant logs and alerts','Confirm the affected accounts and hosts','Escalate to the authorized security team','Record findings and recommended containment'],
    NETWORK:['Verify gateway and DNS reachability','Check recent configuration changes','Compare affected and unaffected network segments','Escalate if service does not recover'],
    ROUTINE:['Record the completed activity','Confirm expected systems are operating','Share notes with the operations team','Schedule the next planned check'],
  };
  const excerpt = input.slice(0,130).trim();
  
return {
  category: label,
  priority: assessPriority(input),
  summary: `${label} scenario: ${excerpt}${input.length > 130 ? '…' : ''}`,
  recommendedActions: plans[label] ?? plans.ROUTINE,
  note: 'Illustrative rules-based playbook. Human review required.'
};
}

export async function executeWorkflow({nodes,edges,input,onEvent=()=>{},delay=220,generateLLM=null}) {
  validateWorkflow(nodes,edges);
  if (!input?.trim()) throw new Error('Enter a scenario to run.');
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const visited=new Set();
  const queue=[nodes.find(n=>n.type==='trigger').id];
  const outputs={};
  let classification=null;
  let response=null;
  const logs=[];
  async function emit(type,id,detail){
    const line={ type, nodeId:id, detail, at:new Date().toISOString() };
    logs.push(line); onEvent(line);
  }
  while(queue.length){
    const id=queue.shift();
    if (visited.has(id)) continue;
    visited.add(id);
    const node=byId.get(id);
    await emit('node:start', id, `${node.data?.label??node.type} started`);
    await new Promise(r=>setTimeout(r,delay));
    let value;
    if(node.type==='trigger') value={input,characters:input.length};
    if(node.type==='classifier'){ classification=classifyText(input); value=classification; }
    if(node.type==='router'){classification??=classifyText(input); value={path:classification.label==='SECURITY'?'security':'other',label:classification.label};}
    if(node.type==='action'){classification??=classifyText(input); response=responseFor(classification.label,input); value=response;}
    if(node.type==='llm') {
      if(!generateLLM) throw new Error('LLM node requires a running Ollama instance. See README.');
      value={generatedText:await generateLLM(input,node.data?.prompt)};
    }
    if(node.type==='output') value={classification:classification??classifyText(input),response:response??responseFor((classification??classifyText(input)).label,input),input};
    outputs[id]=value;
    await emit('node:complete',id,`${node.data?.label??node.type} complete`);
    const outgoing=edges.filter(e=>e.source===id);
    for(const edge of outgoing){
      if(node.type==='router' && edge.sourceHandle && edge.sourceHandle!==(classification.label==='SECURITY'?'security':'other')) continue;
      queue.push(edge.target);
    }
  }
  return {classification,report:response??responseFor((classification??classifyText(input)).label,input),outputs,logs,executedNodeIds:[...visited]};
}

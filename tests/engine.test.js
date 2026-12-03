import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyText,validateWorkflow,executeWorkflow,starterNodes,starterEdges,responseFor,sampleIncidents,assessPriority} from '../server/engine.js';
test('classifies three distinct training scenarios',()=>{
 for(const scenario of sampleIncidents){assert.equal(classifyText(scenario.text).label,scenario.category);}
});
test('rejects cycles',()=>{
 assert.throws(()=>validateWorkflow(starterNodes,[...starterEdges,{id:'cycle',source:'final',target:'source'}]),/cycle/);
});
test('validates starter graph',()=>assert.equal(validateWorkflow(starterNodes,starterEdges),true));
test('routes security to security playbook, not operations',async()=>{
 const result=await executeWorkflow({nodes:starterNodes,edges:starterEdges,input:sampleIncidents[0].text,delay:0});
 assert.equal(result.classification.label,'SECURITY');
 assert.ok(result.executedNodeIds.includes('sec'));
 assert.ok(!result.executedNodeIds.includes('ops'));
 assert.ok(result.executedNodeIds.includes('final'));
});
test('routes network to operations, not security',async()=>{
 const result=await executeWorkflow({nodes:starterNodes,edges:starterEdges,input:sampleIncidents[1].text,delay:0});
 assert.ok(result.executedNodeIds.includes('ops'));
 assert.ok(!result.executedNodeIds.includes('sec'));
});
test('playbook creates useful recommendations',()=>assert.equal(responseFor('NETWORK','x').recommendedActions.length,4));

test('assigns correct incident priorities', () => {
  assert.equal(assessPriority('Ransomware detected'), 'HIGH');
  assert.equal(assessPriority('DNS outage reported'), 'MEDIUM');
  assert.equal(assessPriority('Weekly training completed'), 'LOW');
});

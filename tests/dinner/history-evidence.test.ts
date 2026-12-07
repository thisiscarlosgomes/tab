import assert from 'node:assert/strict';
import {test} from 'node:test';
import {relevantOlderMessages} from '../../src/lib/dinner/agent/history-evidence';

test('older evidence retains original and correction chronologically without duplicating recent context',()=>{
  const messages=[{text:'Archive label: Cedar',role:'user',seq:1},{text:'Correction: archive label is Maple',role:'user',seq:2},...Array.from({length:25},(_,i)=>({text:'Unrelated small talk',role:'user',seq:i+3}))];
  assert.deepEqual(relevantOlderMessages(messages,'What is the current archive label?').map(m=>m.seq),[1,2]);
  assert.deepEqual(relevantOlderMessages(messages,'What is the current weather?'),[]);
  assert.deepEqual(relevantOlderMessages(messages.slice(-25),'archive label'),[]);
});
test('older evidence has bounded size, prefers stronger recent matches and preserves speaker provenance',()=>{
  const older=Array.from({length:20},(_,i)=>({text:`Archive label ${i}: ${'x'.repeat(2100)}`,role:i%2?'assistant':'user',seq:i+1}));
  const found=relevantOlderMessages([...older,...Array.from({length:25},(_,i)=>({text:'Filler',role:'user',seq:i+21}))],'archive label');
  assert.equal(found.length,6);
  assert.deepEqual(found.map(m=>m.seq),[15,16,17,18,19,20]);
  assert.ok(found.every(m=>m.text.length===2000 && m.truncated));
  assert.equal(found[0].role,'user');
  assert.equal(found[1].role,'assistant');
});

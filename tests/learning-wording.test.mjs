import test from 'node:test';
import assert from 'node:assert/strict';
import {LAB_CATALOG,DEFAULT_LAB_SETTINGS,buildLabLesson} from '../dist/supabase/functions/_shared/learning-lab-content.js';
import {PHONICS_UNITS} from '../dist/supabase/functions/_shared/phonics-curriculum.js';
import {LEARNING_LESSONS} from '../dist/supabase/functions/_shared/learning-content.js';

// A Korean particle after a quoted word must match how the word ends: ‘사과’를 but ‘잼’을.
// After English or punctuation the right particle depends on pronunciation, so wording avoids it.
const PAIRS={'을':'를','를':'을','은':'는','는':'은','이':'가','가':'이','과':'와','와':'과','이라는':'라는','라는':'이라는'};
const NEEDS_FINAL=new Set(['을','은','이','과','이라는']);
const QUOTED=/[‘“]([^’”]+)[’”](이라는|라는|을|를|은|는|이|가|과|와)(?![가-힣])/g;
function problems(text){
 const found=[];
 for(const [,word,particle] of text.matchAll(QUOTED)){
  const last=word.replace(/[.!?]+$/,'').at(-1)??'',code=last.charCodeAt(0)-0xac00;
  if(code<0||code>11171){found.push(`‘${word}’${particle}: particle after non-Korean text`);continue;}
  const hasFinal=code%28!==0;
  if(hasFinal!==NEEDS_FINAL.has(particle))found.push(`‘${word}’${particle} should be ‘${word}’${PAIRS[particle]}`);
 }
 return found;
}
function strings(value,out=[]){
 if(typeof value==='string')out.push(value);
 else if(Array.isArray(value))value.forEach(v=>strings(v,out));
 else if(value&&typeof value==='object')Object.values(value).forEach(v=>strings(v,out));
 return out;
}
test('the checker itself tells consonant- and vowel-final words apart',()=>{
 assert.deepEqual(problems('‘사과’를 ‘잼’을 ‘뚱뚱한’을 “하늘”이라는 ‘비가 와요.’라는'),[]);
 assert.equal(problems('‘뚱뚱한’를').length,1);assert.equal(problems('‘fat’를').length,1);assert.equal(problems('“I am sad.”는').length,1);
});
test('every generated learning step uses particles that match the quoted word',()=>{
 const found=new Set();
 for(const unit of PHONICS_UNITS)for(let offset=0;offset<unit.words.length;offset++)
  for(const text of strings(buildLabLesson('english-phonics',{...DEFAULT_LAB_SETTINGS,phonicsUnit:unit.id},offset)))problems(text).forEach(p=>found.add(p));
 for(const lesson of LAB_CATALOG.filter(l=>l.id!=='english-phonics'))for(let seed=0;seed<60;seed++)
  for(const text of strings(buildLabLesson(lesson.id,DEFAULT_LAB_SETTINGS,seed)))problems(text).forEach(p=>found.add(p));
 for(const text of strings(LEARNING_LESSONS))problems(text).forEach(p=>found.add(p));
 assert.deepEqual([...found],[]);
});

const fs = require('node:fs');
const assert = require('node:assert/strict');
const js = fs.readFileSync('public/academy.js', 'utf8');
const html = fs.readFileSync('public/academy.html', 'utf8');
for (const grade of [3,4,5,6,7,8,9,10]) assert.ok(js.includes('\n'+grade+':['), 'Missing class '+grade);
assert.ok(js.includes('const hiUI='), 'Hindi UI dictionary missing');
assert.ok(html.includes('id="mobileMore"'), 'Mobile More navigation missing');
function extract(start,end){const a=js.indexOf(start),b=js.indexOf(end,a);assert.ok(a>=0&&b>a,'Missing '+start);return js.slice(a,b)}
const makeQuestionSet=new Function('classNo',extract('function questionSet(name)','function masterySet(name)')+';return questionSet');
const topicNames=['Numbers Around Us','Fractions','Decimals','Percent','Linear Equations','Quadratic Equations','Geometry','Arithmetic Progressions','Trigonometry','Statistics & Probability','Surface Areas & Volumes'];
for(let grade=3;grade<=10;grade++){
 const getQuestions=makeQuestionSet(()=>grade);
 for(const topic of topicNames){
  const questions=getQuestions(topic);
  assert.equal(questions.length,10,'Expected 10 questions: class '+grade+', '+topic);
  assert.equal(new Set(questions.map(q=>q.q)).size,10,'Duplicate questions: '+topic);
  for(const q of questions){assert.equal(q.o.length,4);assert.ok(q.a>=0&&q.a<4);assert.ok(q.o[q.a]!==undefined)}
 }
 const chapters=topicNames.map(name=>[name]);
 const tests=new Function('$','classNo','allChapters','questionSet',extract('function testQuestions(mode)','function testPage()')+';return testQuestions')(()=>({value:topicNames[0]}),()=>grade,()=>chapters,getQuestions);
 assert.equal(tests('drill').length,5);
 assert.equal(tests('chapter').length,10);
 assert.equal(tests('board').length,10);
}
console.log('Academy content checks passed for Classes 3–10.');

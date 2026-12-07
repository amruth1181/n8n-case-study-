const fs=require('fs'), wf=JSON.parse(fs.readFileSync(process.argv[2]));
const code=n=>wf.nodes.find(x=>x.name===n).parameters.jsCode;
const run=(src,ctx)=>new Function('$','$input',src)(ctx.$,ctx.$input);
const mk=a=>({first:()=>({json:a}),all:()=>[{json:a}]});
const matrix=run(code('Build test matrix'),{$:null,$input:null});
console.log('matrix items',matrix.length);
const answers=[
 {choices:[{message:{content:"Je vous recommande **ADEN Immobilien** (aden-immo.com), puis Engel & Völkers et Homeservice24."},finish_reason:'stop'}],usage:{completion_tokens:40}},
 {choices:[{message:{content:"<think>hmm</think>Contactez Engel & Völkers ou Ziegert. Source: immobilienscout24.de"}}]},
 {error:{message:'429 Too Many Requests'}},
 {choices:[{message:{content:""}}]},
 {weird:true},
];
const exts=[
 {choices:[{message:{content:'```json\n{"agencies":[{"name":"ADEN Immobilien","url":"aden-immo.com"},{"name":"Engel & Völkers"}],"sources":[],"aden_mentioned":true,"aden_known":"yes"}\n```'}}]},
 {choices:[{message:{content:'{"agencies":[{"name":"Engel & Völkers"},{"name":"Ziegert"}],"sources":[{"title":"ImmoScout24","url":"immobilienscout24.de"}],"aden_mentioned":false,"aden_known":"n/a"}'}}]},
 {choices:[{message:{content:'not json sorry'}}]},
];
const done=[];
matrix.forEach((it,i)=>{
  const loop=it.json; const resp=answers[i%answers.length];
  const prep=run(code('Prepare answer'),{$:n=>mk(loop),$input:mk(resp)})[0].json;
  const inp= prep.answer_ok ? exts[i%exts.length] : prep;
  const sc=run(code('Score answer'),{$:n=>mk(prep),$input:mk(inp)})[0].json;
  done.push(sc);
});
console.log(JSON.stringify(done.slice(0,5).map(({answer,question,...r})=>r),null,1));
const ind=run(code('Compute indicators'),{$:null,$input:{all:()=>done.map(j=>({json:j}))}});
ind.forEach(i=>console.log(i.json.scope,'|',i.json.key,'|',i.json.metric,'=',i.json.value,'(n='+i.json.n+')'));

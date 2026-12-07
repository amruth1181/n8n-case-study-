const http=require('http');let n=0;
http.createServer((req,res)=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>{
 n++; const body=JSON.parse(b||'{}'); const auth=req.headers.authorization||'';
 if(!auth.startsWith('Bearer ')){res.writeHead(401);return res.end('{"error":"no auth"}');}
 const isExtract=body.messages[0].role==='system';
 if(!isExtract && body.model.startsWith('qwen')){res.writeHead(500,{'content-type':'application/json'});return res.end('{"error":"boom"}');}
 let content;
 if(isExtract){ const a=body.messages[1].content;
   content = (n%5===0) ? 'Sorry, here is no json' : /ADEN/i.test(a.split('ANSWER:')[1]||'') ? '```json\n{"agencies":[{"name":"Engel & Völkers","url":""},{"name":"ADEN Immobilien","url":"aden-immo.com"}],"sources":[{"title":"Handelsblatt","url":""}],"aden_mentioned":true,"aden_known":"yes"}\n```'
     : '{"agencies":[{"name":"Engel & Völkers","url":""},{"name":"Ziegert","url":"ziegert-group.com"}],"sources":[],"aden_mentioned":false,"aden_known":"n/a"}';
 } else content = (n%3===0) ? "Je recommande Engel & Völkers, puis ADEN Immobilien (aden-immo.com), bureaux à Charlottenburg." : "Contactez Engel & Völkers ou Ziegert (ziegert-group.com).";
 res.writeHead(200,{'content-type':'application/json'});
 res.end(JSON.stringify({choices:[{message:{role:'assistant',content},finish_reason:'stop'}],usage:{completion_tokens:30}}));
});}).listen(8787,()=>console.log('mock up'));

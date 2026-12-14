import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';
import {indexedDB} from 'fake-indexeddb';
const html=readFileSync(new URL('./release/preview/index.html',import.meta.url),'utf8');
const script=readFileSync(new URL('./src/app.js',import.meta.url),'utf8').replace('/*__WORKSPACE__*/',readFileSync(new URL('./src/workspace.js',import.meta.url),'utf8'));
const w=new Window({url:'https://skullaistudio.blogspot.com/',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
const d=w.document;w.indexedDB=indexedDB;
d.write(html.replace(/<script>[\s\S]*?<\/script>/,'') );
let calls=[];
w.fetch=async (url,opts={})=>{if(url.endsWith('/health'))return new w.Response('ok',{status:200});calls.push({url,opts});if(url.includes('/api/image'))return new w.Response(new w.Blob([Uint8Array.from([0xff,0xd8,0xff,...new Array(3500).fill(1)])],{type:'image/jpeg'}),{status:200,headers:{'content-type':'image/jpeg'}});if(url.includes('/api/agent'))return new w.Response(JSON.stringify({parts:[{text:'AURIX-REAL-MOCK-RESULT'}]}),{status:200,headers:{'content-type':'application/json'}});return new w.Response('AURIX-REAL-MOCK-RESULT',{status:200,headers:{'content-type':'text/plain'}})};
w.URL.createObjectURL=()=> 'blob:mock';w.URL.revokeObjectURL=()=>{};
w.eval(script);
const go=async(r)=>{w.location.hash='#'+r;await tick()};
const tick=()=>new Promise(r=>setTimeout(r,30));
assert.match(d.title,/AURIX/);
assert.equal(d.querySelectorAll('[data-route]').length,15);
assert.ok(d.querySelector('#login-google'));assert.equal(d.querySelector('#login-guest'),null);assert.equal(d.querySelector('#login-google').disabled,true);assert.match(d.querySelector('.auth-intro h1').textContent,/AURIX/);assert.doesNotMatch(d.querySelector('#view').textContent,/ChatGPT/);assert.equal(d.querySelector('.auth-brand img').getAttribute('src').startsWith('data:image/webp;base64,'),true);assert.ok(d.querySelector('.auth-consent a[href="#terms"]'));await go('image');assert.ok(d.querySelector('.auth-screen'));await go('terms');assert.match(d.querySelector('#view').textContent,/Terms of Service/);await go('login');w.AurixCloud={user:null,getIdToken:async()=> 'mock-firebase-id-token',signIn:async()=>{throw Object.assign(Error('Closed'),{code:'auth/popup-closed-by-user'})},signOut:async()=>{w.AurixCloud.user=null;w.dispatchEvent(new w.Event('aurix-cloud'))},list:async()=>[]};w.dispatchEvent(new w.Event('aurix-cloud'));assert.equal(d.querySelector('#login-google').disabled,false);d.querySelector('#login-google').click();await tick();assert.match(d.querySelector('#login-status').textContent,/cancelled/i);w.AurixCloud.user={uid:'alpha',email:'alpha@example.test'};w.dispatchEvent(new w.Event('aurix-cloud'));await tick();assert.ok(d.querySelector('.dashboard'));assert.ok(d.querySelector('.live-skull').getAttribute('src').startsWith('data:image/webp;base64,'));assert.equal(d.querySelectorAll('.nav a .nav-icon').length,16);assert.deepEqual([...d.querySelectorAll('.dash-stat strong')].map(x=>x.textContent),['0','0','0','0']);assert.ok(d.querySelector('#workspace-search'));assert.equal(d.querySelectorAll('.dash-action:not(.off)').length,5);await go('billing');assert.match(d.querySelector('#view').textContent,/No paid AURIX subscription/);

await go('image');
assert.equal(d.querySelectorAll('#styles .chip').length,8);assert.equal(d.querySelectorAll('#qualities .chip').length,2);
assert.equal(d.querySelectorAll('#ratios .chip').length,1);assert.match(d.querySelector('#view').textContent,/Workers AI/);
d.querySelector('#img-prompt').value='orange cat in a library';
d.querySelector('#image-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();
assert.equal(calls.length,1);assert.match(calls[0].url,/\/api\/image$/);const imgBody=JSON.parse(calls[0].opts.body);assert.match(imgBody.prompt,/^orange cat in a library\. Photorealistic/);assert.equal(imgBody.ratio,'1:1');assert.equal(imgBody.quality,'detail');assert.equal(calls[0].opts.headers.Authorization,'Bearer mock-firebase-id-token');
assert.equal(d.querySelectorAll('#img-gallery .img-card').length,1);
d.querySelector('#img-prompt').value='تفاحة حمراء على طبق أزرق';d.querySelector('#image-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();assert.equal(calls.length,1);assert.match(d.querySelector('#img-state').textContent,/Arabic prompts/);
w.localStorage.removeItem('aurix_v1_last_image');const fetchOk=w.fetch;w.fetch=async(url,opts={})=>{calls.push({url,opts});return new w.Response(new w.Blob([new Uint8Array([0xff,0xd8,0xff])],{type:'image/jpeg'}),{status:402,headers:{'content-type':'image/jpeg','retry-after':'25'}})};d.querySelector('#img-prompt').value='a blue boat on a lake';d.querySelector('#image-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();assert.match(d.querySelector('#img-state').textContent,/25 seconds/);assert.equal(d.querySelectorAll('#img-gallery .img-card').length,1);w.fetch=fetchOk;
w.localStorage.removeItem('aurix_v1_last_image');w.fetch=async()=>new w.Response('AI provider unavailable.',{status:502,headers:{'content-type':'text/plain'}});d.querySelector('#img-prompt').value='a blue bird on a branch';d.querySelector('#image-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();assert.match(d.querySelector('#img-state').textContent,/temporarily unavailable/);assert.equal(d.querySelectorAll('#img-gallery .img-card').length,1);w.fetch=fetchOk;
await go('writer');d.querySelector('#writer-prompt').value='Write a three-sentence test';d.querySelector('#writer-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();
assert.equal(calls.length,3);assert.equal(calls[2].opts.method,'POST');assert.match(calls[2].url,/\/api\/text$/);assert.equal(d.querySelector('#writer-text').textContent,'AURIX-REAL-MOCK-RESULT');
w.localStorage.removeItem('aurix_v1_last_text');const normalFetch=w.fetch;w.fetch=(_url,opts)=>new Promise((_ok,reject)=>opts.signal.addEventListener('abort',()=>reject(new w.DOMException('Cancelled','AbortError'))));d.querySelector('#writer-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.ok(d.querySelector('#writer-state .spinner'));d.querySelector('#writer-state button').click();await tick();assert.match(d.querySelector('#writer-state').textContent,/cancelled/i);assert.equal(d.querySelector('#writer-go').disabled,false);w.fetch=normalFetch;
await go('video');assert.match(d.querySelector('#view').textContent,/not configured a provider/);assert.equal(d.querySelectorAll('#view form').length,0);
await go('chat');assert.ok(d.querySelector('#chat-file'));assert.match(d.querySelector('#chat-attachment').textContent,/Up to 6 images/);d.querySelector('#chat-input').value='What is AURIX?';d.querySelector('#chat-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();assert.match(calls.at(-1).url,/\/api\/agent$/);const agentBody=JSON.parse(calls.at(-1).opts.body);assert.equal(agentBody.messages.at(-1).parts.at(-1).text,'What is AURIX?');assert.deepEqual(agentBody.tools,[]);assert.match(d.querySelector('#chat-messages').textContent,/AURIX-REAL-MOCK-RESULT/);
// Workspace: Agent reads Gmail through a tool call, with the user's connected read-only token.
w.confirm=()=>true;w.AurixCloud.connectGoogleServices=async(scopes)=>{assert.ok(scopes.some(x=>/gmail\.readonly$/.test(x)));return 'token-abc'};
d.querySelector('#ws-connect').click();await tick();assert.match(d.querySelector('#ws-links').textContent,/read-only/);
d.querySelector('#mode-agent').click();assert.equal(d.querySelector('#mode-agent').getAttribute('aria-pressed'),'true');
const agentCalls=[];const agentFetch=w.fetch;let step=0;
w.fetch=async(url,opts={})=>{agentCalls.push({url:String(url),opts});
  if(String(url).includes('/api/agent')){step++;
    if(step===1)return new w.Response(JSON.stringify({parts:[{functionCall:{name:'search_gmail',args:{query:'from:bank'}},thoughtSignature:'sig-1'}]}),{status:200,headers:{'content-type':'application/json'}});
    return new w.Response(JSON.stringify({parts:[{text:'You have one bank statement.'}]}),{status:200,headers:{'content-type':'application/json'}});}
  if(String(url).includes('gmail.googleapis.com/gmail/v1/users/me/messages?'))return new w.Response(JSON.stringify({messages:[{id:'m1'}]}),{status:200,headers:{'content-type':'application/json'}});
  if(String(url).includes('/messages/m1'))return new w.Response(JSON.stringify({snippet:'Your statement is ready',payload:{headers:[{name:'From',value:'bank@example.test'},{name:'Subject',value:'Statement'}]}}),{status:200,headers:{'content-type':'application/json'}});
  return new w.Response('unexpected',{status:500});};
d.querySelector('#chat-input').value='any bank mail?';d.querySelector('#chat-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,120));
const gmailCall=agentCalls.find(c=>c.url.includes('gmail.googleapis.com'));assert.equal(gmailCall.opts.headers.Authorization,'Bearer token-abc');
const agentReqs=agentCalls.filter(c=>c.url.includes('/api/agent')).map(c=>JSON.parse(c.opts.body));assert.deepEqual(agentReqs[0].tools,['search_gmail','search_drive']);
const followUp=agentReqs[1].messages.at(-1).parts[0].functionResponse;assert.equal(followUp.name,'search_gmail');assert.match(followUp.response.result,/bank@example\.test/);
assert.equal(agentReqs[1].messages.at(-2).parts[0].thoughtSignature,'sig-1');
assert.match(d.querySelector('#chat-messages').textContent,/You have one bank statement\./);assert.match(d.querySelector('#chat-messages').textContent,/Gmail: "from:bank"/);
w.fetch=agentFetch;d.querySelector('#mode-agent').click();
// Threads: a new chat archives the previous conversation and it can be reopened.
d.querySelector('#ws-new').click();await tick();assert.equal(d.querySelectorAll('#chat-messages .chat-line').length,0);assert.equal(d.querySelectorAll('.ws-thread').length,1);
d.querySelector('.ws-thread-open').click();await tick();assert.match(d.querySelector('#chat-messages').textContent,/You have one bank statement/);assert.equal(d.querySelectorAll('.ws-thread').length,0);
// Disconnecting ends the Google token for this session.
d.querySelector('#ws-connect').click();await tick();assert.equal(d.querySelector('#ws-connect').getAttribute('aria-pressed'),'false');
// Image mode creates a realistic image through the Worker and stores it on this device.
w.localStorage.removeItem('aurix_v1_last_image');d.querySelector('#mode-image').click();
d.querySelector('#chat-input').value='a fresh bakery counter in morning light';d.querySelector('#chat-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();await tick();
assert.match(calls.at(-1).url,/\/api\/image$/);assert.match(JSON.parse(calls.at(-1).opts.body).prompt,/Photorealistic/);
assert.ok(d.querySelector('#chat-messages img.ws-img'));
d.querySelector('#mode-image').click();
await go('settings');assert.ok(d.querySelector('#google-signout'));
d.querySelector('[data-lang="ar"]').click();await go('home');assert.equal(d.documentElement.dir,'rtl');
await go('history');assert.ok(d.querySelectorAll('.hist-card').length>0);w.AurixCloud.user={uid:'beta',email:'beta@example.test'};w.dispatchEvent(new w.Event('aurix-cloud'));await go('history');assert.match(d.querySelector('#view').textContent,/No history yet|لا يوجد سجل بعد/);w.AurixCloud.user={uid:'alpha',email:'alpha@example.test'};w.dispatchEvent(new w.Event('aurix-cloud'));await go('history');assert.ok(d.querySelectorAll('.hist-card').length>0);await go('projects');await tick();assert.ok(d.querySelector('#cloud-items'));await go('settings');d.querySelector('#google-signout').click();await tick();assert.equal(w.location.hash,'#login');assert.ok(d.querySelector('.auth-screen'));await go('image');assert.ok(d.querySelector('.auth-screen'));assert.equal(d.querySelector('#image-form'),null);
console.log('PASS: Cloudflare API route/JWT header, local image storage, Google-only gate, logout, account isolation, request cancel and RTL');
w.happyDOM.abort();

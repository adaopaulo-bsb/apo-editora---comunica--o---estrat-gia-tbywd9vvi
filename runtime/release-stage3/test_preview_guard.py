"""Native proof of protected preview; no provider calls."""
import os, pathlib, tempfile,subprocess,shutil,socket,secrets,hashlib,time,urllib.request,urllib.error,json
root=pathlib.Path.cwd();pb=root.parent/'livr-railway-prova/pocketbase'
with tempfile.TemporaryDirectory(prefix='livr-preview-guard-') as t:
 d=pathlib.Path(t);h=d/'hooks';shutil.copytree(root/'pocketbase/hooks',h);shutil.copy2(root/'runtime/release-stage3/hooks/preview_guard.pb.js',h)
 m=d/'migrations';shutil.copytree(root/'synthetic-migrations',m);shutil.copy2(root/'runtime/stage3/migrations/0040_reserva_duravel_raio_x.js',m)
 port=socket.socket();port.bind(('127.0.0.1',0));p=port.getsockname()[1];port.close()
 token=secrets.token_urlsafe(48)
 env={**os.environ,'LIVR_PREVIEW_GUARD_ENABLED':'true','LIVR_PREVIEW_GATE_SHA256':hashlib.sha256(token.encode()).hexdigest(),'LIVR_PREVIEW_RECIPIENT':'author@example.invalid','LIVR_RUNTIME_MODE':'prelaunch','LIVR_RAIOX_EXTERNAL_ENABLED':'false','LIVR_EMAIL_EXTERNAL_ENABLED':'false','LIVR_EMAIL_TRANSPORT':'disabled'}
 for name in ['ANTHROPIC_API_KEY','RESEND_API_KEY']:env.pop(name,None)
 args=[str(pb),f'--dir={d/"data"}',f'--hooksDir={h}',f'--migrationsDir={m}']
 subprocess.run(args+['migrate','up'],env=env,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 proc=subprocess.Popen(args+['serve',f'--http=127.0.0.1:{p}',f'--publicDir={root/"dist"}','--hooksWatch=false'],env=env,stdout=open(d/'pb.log','w'),stderr=subprocess.STDOUT)
 op=urllib.request.build_opener(urllib.request.ProxyHandler({}));base=f'http://127.0.0.1:{p}'
 def get(path,cookie=None,payload=None):
  headers={'Content-Type':'application/json'}
  if cookie:headers['Cookie']=cookie
  try:
   with op.open(urllib.request.Request(base+path,json.dumps(payload).encode() if payload is not None else None,headers),timeout=5) as r:return r.status,r.read(),r.headers
  except urllib.error.HTTPError as err:return err.code,err.read(),err.headers
 try:
  for _ in range(100):
   if proc.poll() is not None:raise RuntimeError((d/'pb.log').read_text()[-1500:])
   try:
    if get('/api/health')[0]==200:break
   except OSError:pass
   time.sleep(.1)
  else:raise RuntimeError('PB not ready')
  for path in ['/','/raio-x','/minha-area','/backend/v1/catalogo-editorial','/_/','/api/collections/users/records']:
   assert get(path)[0]==403,(path,get(path)[0])
   assert get(path,'livr_preview=spoofed')[0]==403
  good='livr_preview='+token
  for path in ['/','/raio-x','/minha-area','/backend/v1/catalogo-editorial']:
   status,body,head=get(path,good);assert status==200,(path,status,body[:200]);assert 'no-store' in head.get('Cache-Control','')
  assert get('/',good+'; livr_preview=bogus')[0]==403
  payload={'email':'unauthorized@example.invalid','password':'ExamplePassword_forTest01','passwordConfirm':'ExamplePassword_forTest01','role':'autor','name':'Teste'}
  assert get('/api/collections/users/records',good,payload)[0] in (400,403)
  print('PASS: native routes, invalid/duplicate cookie, exclusive account; no external keys, no real emails or AI')
 finally:
  proc.terminate();proc.wait(timeout=10)

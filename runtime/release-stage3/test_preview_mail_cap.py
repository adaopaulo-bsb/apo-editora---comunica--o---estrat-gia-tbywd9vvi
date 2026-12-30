import sqlite3, pathlib, tempfile, subprocess, socket, json, secrets, time, urllib.request, urllib.error, threading, http.server, os, zipfile, re, shutil
root=pathlib.Path(__file__).resolve().parents[2];pb=root.parent/'livr-railway-prova/pocketbase';src=next((root/'runtime/restore-proof-Pfoan1/backups').glob('*.zip')); inbox=[];state={'reject':False}
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_POST(self):
  assert self.path=='/emails';data=json.loads(self.rfile.read(int(self.headers['Content-Length'])));assert self.headers['Authorization']=='Bearer synthetic-only';assert self.headers['Idempotency-Key'].startswith('livr-');assert all(a.endswith('@example.invalid') for a in data['to']);inbox.append(data);self.send_response(503 if state['reject'] else 200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{"error":"synthetic"}' if state['reject'] else b'{"id":"test-email-id"}')
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
with tempfile.TemporaryDirectory(prefix='livr-mail-hml-') as tmp:
 t=pathlib.Path(tmp);d=t/'data';d.mkdir();empty=t/'empty';empty.mkdir()
 with zipfile.ZipFile(src) as z:
  assert 'SYNTHETIC_ONLY' in z.namelist();z.extract('data.db',d)
 with sqlite3.connect(d/'data.db') as db:
  db.execute('CREATE TABLE livr_preview_mail_budget (id INTEGER PRIMARY KEY CHECK(id=1),used INTEGER NOT NULL CHECK(used BETWEEN 0 AND 4))');db.execute('INSERT INTO livr_preview_mail_budget VALUES (1,0)')
 hooks=t/'hooks';shutil.copytree(root/'runtime/stage2/hooks',hooks);shutil.copy2(root/'runtime/release-stage3/hooks/email_https.pb.js',hooks/'email_https.pb.js');args=[str(pb),f'--dir={d}',f'--hooksDir={hooks}',f'--migrationsDir={empty}'];email='mail-test-super@example.invalid';pw='Test!'+secrets.token_urlsafe(32);subprocess.run(args+['superuser','upsert',email,pw],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 env={'PATH':os.environ['PATH'],'HOME':tmp,'LIVR_RUNTIME_MODE':'local-loopback-test','LIVR_EMAIL_TRANSPORT':'resend','LIVR_EMAIL_LOOPBACK_TEST':'true','LIVR_EMAIL_TEST_ENDPOINT':f'http://127.0.0.1:{server.server_port}/emails','RESEND_API_KEY':'synthetic-only','RESEND_FROM':'Livr Teste <test@example.invalid>','SITE_URL':'https://example.invalid','LIVR_PREVIEW_GUARD_ENABLED':'true','LIVR_PREVIEW_RECIPIENT':'preview-author@example.invalid'};base=f'http://127.0.0.1:{port}';proc=subprocess.Popen(args+['serve',f'--http=127.0.0.1:{port}'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  def req(path,obj=None,token=None,method=None,expected=(200,204)):
   h={'Content-Type':'application/json'}
   if token:h['Authorization']=token
   try:
    with urllib.request.urlopen(urllib.request.Request(base+path,json.dumps(obj).encode() if obj is not None else None,h,method=method),timeout=10) as r:s,b=r.status,r.read()
   except urllib.error.HTTPError as e:s,b=e.code,e.read()
   if s not in expected:raise RuntimeError('unexpected_'+str(s)+'_'+path.split('/')[-1])
   return json.loads(b) if b else None
  for _ in range(100):
   try:req('/api/health');break
   except OSError:time.sleep(.1)
  else:raise RuntimeError('health unavailable')
  at=req('/api/collections/_superusers/auth-with-password',{'identity':email,'password':pw})['token']
  def await_inbox(n):
   for _ in range(60):
    if len(inbox)>=n:return
    time.sleep(.1)
   raise RuntimeError('test_inbox_timeout_count_'+str(len(inbox)))
  author='preview-author@example.invalid';apw='Test!'+secrets.token_urlsafe(32);u=req('/api/collections/users/records',{'email':author,'password':apw,'passwordConfirm':apw,'name':'Autor fictício','role':'autor','ativo':True,'verified':False},at)
  req('/api/collections/users/request-verification',{'email':author});await_inbox(1);assert len(inbox)==1 and inbox[0]['to']==[author] and inbox[0]['html']
  # Native PocketBase tokens stay in the email body; do not print them.
  token=re.search(r'(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)',inbox[0]['html']).group(1)
  req('/api/collections/users/confirm-verification',{'token':token});assert req('/api/collections/users/records/'+u['id'],token=at)['verified']
  req('/api/collections/users/request-password-reset',{'email':author});await_inbox(2);assert len(inbox)==2
  token=re.search(r'(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)',inbox[1]['html']).group(1);new='Test!'+secrets.token_urlsafe(32)
  req('/api/collections/users/confirm-password-reset',{'token':token,'password':new,'passwordConfirm':new});req('/api/collections/users/auth-with-password',{'identity':author,'password':new})
  obra=req('/api/collections/obras/records',{'titulo':'TESTE_PRIVADO_SEM_DIVULGACAO','autor_id':u['id'],'estado':'raio_x'},at)
  req('/api/collections/raio_x/records',{'obra':obra['id'],'versao':'teste','origem':'simulado','status':'pronto','resultado':{'resumo':'CONTEUDO_PRIVADO_NAO_ENVIAR','nota':5}},at);await_inbox(3);assert inbox[2]['subject']=='Seu Raio-X está pronto' and 'CONTEUDO_PRIVADO_NAO_ENVIAR' not in json.dumps(inbox[2]) and 'TESTE_PRIVADO_SEM_DIVULGACAO' not in json.dumps(inbox[2])
  state['reject']=True;before=len(inbox);req('/api/collections/users/request-password-reset',{'email':author},expected=(200,204,400,500));await_inbox(before+1);assert len(inbox)==before+1
  state['reject']=False
  # Verify the next mail attempt is denied before contact; even failure consumes reservation.
  req('/api/collections/users/request-password-reset',{'email':author},expected=(200,204,400,429,500));time.sleep(1)
  assert len(inbox)==4
  with sqlite3.connect(d/'data.db') as db:assert db.execute('SELECT used FROM livr_preview_mail_budget WHERE id=1').fetchone()[0]==4
  print('PASS: 4 durable reservations, fifth blocked; external provider calls zero')
  print(json.dumps({'scope':'synthetic loopback-only, no external provider credentials','verification_mail_via_http':True,'verification_token_accepted':True,'reset_mail_via_http':True,'password_reset_and_login':True,'raio_x_notification_via_http':True,'manuscript_and_diagnosis_not_disclosed_in_email':True,'provider_failure_reaches_adapter':True,'actual_external_email_delivery':False,'real_data':False},indent=2))
 finally:proc.terminate();proc.wait(timeout=10);server.shutdown()

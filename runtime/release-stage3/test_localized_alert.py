"""Native hook, mock endpoint only, no external credentials or real user."""
import pathlib,tempfile,shutil,socket,subprocess,os,http.server,threading,json,time,urllib.request,secrets
root=pathlib.Path.cwd();pb=root.parent/'livr-railway-prova/pocketbase';inbox=[]
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_POST(self):
  assert self.path=='/emails' and self.headers['Authorization']=='Bearer synthetic-only'
  inbox.append(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
  self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{"id":"mock"}')
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
with tempfile.TemporaryDirectory(prefix='livr-alert-local-') as tmp:
 t=pathlib.Path(tmp);h=t/'hooks';h.mkdir();shutil.copy2(root/'pocketbase/hooks/livr_auth_email.pb.js',h);shutil.copy2(root/'runtime/release-stage3/hooks/email_https.pb.js',h)
 (h/'mock_route.pb.js').write_text("""routerAdd('POST','/alert-local-proof',function(e){const rec=$app.findAuthRecordByEmail('_superusers','local-super@example.invalid');$mails.sendRecordAuthAlert($app,rec,'Dispositivo fictício <script> alerta & teste');return e.json(200,{ok:true})})""")
 with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 env={'PATH':os.environ['PATH'],'HOME':tmp,'LIVR_RUNTIME_MODE':'local-loopback-test','LIVR_EMAIL_TRANSPORT':'resend','LIVR_EMAIL_LOOPBACK_TEST':'true','LIVR_EMAIL_TEST_ENDPOINT':f'http://127.0.0.1:{server.server_port}/emails','RESEND_API_KEY':'synthetic-only','RESEND_FROM':'Livr Teste <test@example.invalid>','SITE_URL':'https://example.invalid'}
 args=[str(pb),f'--dir={t/"data"}',f'--hooksDir={h}']
 subprocess.run(args+['superuser','upsert','local-super@example.invalid',secrets.token_urlsafe(32)],check=True,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 proc=subprocess.Popen(args+['serve',f'--http=127.0.0.1:{port}'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(80):
   try:
    with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/health',timeout=2) as r:assert r.status==200;break
   except OSError:time.sleep(.1)
  with urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}/alert-local-proof',data=b'{}',headers={'Content-Type':'application/json'}),timeout=10) as r:assert r.status==200
  assert len(inbox)==1;msg=inbox[0];assert msg['subject']=='Novo acesso à sua conta | Editora Livr';assert 'Dispositivo fictício &lt;script&gt;' in msg['html'] and 'alter' in msg['text'];assert '<script>' not in msg['html']
  print('PASS localized native auth alert; login details preserved, HTML escaped, no external mail')
 finally:proc.terminate();proc.wait(timeout=10);server.shutdown()

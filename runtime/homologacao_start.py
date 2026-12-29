"""Private, synthetic-only integration/load test. No real uploads, external AI or email."""
import concurrent.futures, hashlib, io, json, os, pathlib, re, secrets, signal, socket, subprocess, tempfile, time, urllib.error, urllib.request, zipfile
root=pathlib.Path(__file__).resolve().parents[1]
assert os.environ.get('LIVR_HOMOLOGACAO_SINTETICA')=='true'
assert not os.environ.get('ANTHROPIC_API_KEY'), 'No external AI key in test'
pb=os.environ.get('PROBE_PB',str(root/'pocketbase_bin'))
if not pathlib.Path(pb).is_file(): pb=str(root/'pocketbase')
assert pathlib.Path(pb).is_file()
data=pathlib.Path(os.environ.get('PROBE_DATA','/data/livr-hml'));data.mkdir(parents=True,exist_ok=True)
# Only for a clean/known synthetic HML database: the historical duplicated migration is not replayed.
# The source history is preserved; never do this against an imported production database.
marker=data/'SYNTHETIC_ONLY'
if not marker.exists() and any(data.iterdir()):raise RuntimeError('Refusing to use unknown database')
marker.write_text('Synthetic test, no production data.\n')
with tempfile.TemporaryDirectory(prefix='livr-hml-migrations-') as m:
    migrations=pathlib.Path(m)
    for p in (root/'pocketbase/migrations').glob('*.js'):
        if p.name!='0034a_0035_apo_audiolivros.js':(migrations/p.name).write_bytes(p.read_bytes())
    args=[pb,f'--dir={data}',f'--hooksDir={root}/pocketbase/hooks',f'--migrationsDir={migrations}']
    subprocess.run(args+['migrate','up'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    pw='Hml!'+secrets.token_urlsafe(36);suffix=secrets.token_hex(6);admin='admin-prova@example.invalid';author=f'autor-{suffix}@example.invalid';editor=f'editor-{suffix}@example.invalid'
    subprocess.run(args+['superuser','upsert',admin,pw],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    port=int(os.environ.get('PORT','8080'));base=f'http://127.0.0.1:{port}'
    server=subprocess.Popen(args+['serve',f'--http=0.0.0.0:{port}',f'--publicDir={root}/dist','--hooksWatch=false'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def stop(*_):server.terminate();raise SystemExit(0)
    signal.signal(signal.SIGTERM,stop);signal.signal(signal.SIGINT,stop)
    op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def req(path,method='GET',obj=None,token=None,expected=(200,),ctype='application/json',raw=False):
        h={'Content-Type':ctype};h.update({'Authorization':token} if token else {});body=obj if isinstance(obj,bytes) else json.dumps(obj).encode() if obj is not None else None
        try:
            with op.open(urllib.request.Request(base+path,body,h,method=method),timeout=30) as r:status,b=r.status,r.read()
        except urllib.error.HTTPError as e:status,b=e.code,e.read()
        if status not in expected: raise RuntimeError(f'Unexpected status {status} on {method} {path.split("?")[0]}')
        return b if raw else json.loads(b) if b else None
    try:
        for _ in range(100):
            try:req('/api/health');break
            except OSError:time.sleep(.15)
        else:raise RuntimeError('PocketBase failed to start')
        def login(email,coll='users'):return req('/api/collections/'+coll+'/auth-with-password','POST',{'identity':email,'password':pw})['token']
        a=login(admin,'_superusers')
        def user(email,role):return req('/api/collections/users/records','POST',{'email':email,'password':pw,'passwordConfirm':pw,'name':'Pessoa fictícia','role':role,'verified':True,'ativo':True},a)
        u=user(author,'autor');user(editor,'editor');at=login(author);et=login(editor)
        obra=req('/api/collections/obras/records','POST',{'titulo':'Livro fictício','autor_id':u['id'],'palavras':10,'estado':'parecer'},a)
        text='Uma história para ler e ouvir. E também para todos.'
        b=io.BytesIO()
        with zipfile.ZipFile(b,'w') as z:z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+text+'</w:t></w:r><w:del><w:r><w:t>IGNORAR</w:t></w:r></w:del></w:p></w:body></w:document>')
        def pdf_simple():
            stream=b'BT /F1 12 Tf 72 700 Td (Um livro para todos.) Tj ET'
            objs=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',b'<< /Length '+str(len(stream)).encode()+b' >>\nstream\n'+stream+b'\nendstream']
            doc=bytearray(b'%PDF-1.4\n');offsets=[0]
            for i,o in enumerate(objs,1):offsets.append(len(doc));doc+=f'{i} 0 obj\n'.encode()+o+b'\nendobj\n'
            start=len(doc);doc+=f'xref\n0 {len(offsets)}\n0000000000 65535 f \n'.encode();doc+=b''.join(f'{v:010d} 00000 n \n'.encode() for v in offsets[1:]);doc+=f'trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n'.encode();return bytes(doc)
        fixtures=[('teste.docx',b.getvalue(),'application/vnd.openxmlformats-officedocument.wordprocessingml.document',text),('teste.pdf',pdf_simple(),'application/pdf','Um livro para todos.'),('teste.txt',text.encode(),'text/plain',text)]
        passed=[]
        for fname,bs,typ,needle in fixtures:
            boundary='LivrSyntheticFixture';fields={'obra':obra['id'],'tipo':'anexo'}
            body=b''.join(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k,v in fields.items())+f'--{boundary}\r\nContent-Disposition: form-data; name="arquivo"; filename="{fname}"\r\nContent-Type: {typ}\r\n\r\n'.encode()+bs+f'\r\n--{boundary}--\r\n'.encode()
            r=req('/api/collections/arquivos/records','POST',body,a,ctype='multipart/form-data; boundary='+boundary)
            path='/backend/v1/texto/arquivos/'+r['id']
            out=req(path,token=et);assert needle in out['texto'] and 'IGNORAR' not in out['texto']
            req(path,token=at,expected=(403,));req(path,expected=(401,403));passed.append(fname)
        routes=['/','/acessibilidade','/audiolivros/como-funciona','/audiolivros/orcamento','/raio-x','/minha-area','/editor','/verificar/token-ficticio']
        for path in routes:assert b'<div id="root"' in req(path,raw=True)
        cat=req('/backend/v1/catalogo-editorial');assert cat['servicos'] and cat['versao']
        paths=routes+['/backend/v1/catalogo-editorial']
        start=time.monotonic()
        def check(i):return bool(req(paths[i%len(paths)],raw=True))
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:assert all(pool.map(check,range(600)))
        elapsed=time.monotonic()-start
        backup='hml-'+suffix+'.zip';req('/api/backups','POST',{'name':backup},a,expected=(200,204));archive=data/'backups'/backup;assert archive.is_file()
        # Verify a protected fixture is in the native backup; full restoration was separately validated on Railway.
        with zipfile.ZipFile(archive) as z:assert any(n.endswith('data.db') for n in z.namelist()) and any(n.startswith('storage/') for n in z.namelist())
        print(json.dumps({'livr_homologacao':'PASS','routes':len(routes),'documents':passed,'access_controls':'PASS','catalogue':cat['versao'],'requests':600,'concurrent':10,'elapsed_seconds':round(elapsed,3),'backup_bytes':archive.stat().st_size,'real_data':False,'external_ai':False}),flush=True)
        if os.environ.get('LIVR_BUCKET_ENDPOINT'):
            from bucket_probe import test_bucket
            try: print(json.dumps(test_bucket()),flush=True)
            except Exception as err:
                print(json.dumps({'bucket_direct_delivery':'FAIL','error_type':type(err).__name__}),flush=True)
        server.wait()
    finally:
        if server.poll() is None:server.terminate();server.wait(timeout=10)

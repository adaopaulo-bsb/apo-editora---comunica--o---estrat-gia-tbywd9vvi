"""Isolated, synthetic PocketBase deployment probe; no production data or secrets."""
import contextlib, hashlib, http.server, json, os, pathlib, secrets, signal, socket, subprocess, tempfile, time, urllib.error, urllib.request, zipfile
root = pathlib.Path(__file__).resolve().parent
pb = os.environ.get('PROBE_PB', str(root/'pocketbase'))
data = pathlib.Path(os.environ.get('PROBE_DATA','/data/pb'))
rev=(root/'revision.txt').read_text().strip()
data.mkdir(parents=True, exist_ok=True)
email='probe@example.invalid'
password=secrets.token_urlsafe(36)
fixture=b'Synthetic portability fixture. No production data.\n'
args=lambda d:[pb, f'--dir={d}', '--hooksWatch=false']
# Never expose PocketBase's admin or record endpoints on the public network.
OP=urllib.request.build_opener(urllib.request.ProxyHandler({}))
@contextlib.contextmanager
def backend(d):
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
    base=f'http://127.0.0.1:{port}'
    p=subprocess.Popen(args(d)+['serve',f'--http=127.0.0.1:{port}'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def req(path,method='GET',obj=None,token=None,expected=(200,),ctype='application/json',raw=False):
        h={'Content-Type':ctype}; h.update({'Authorization':token} if token else {})
        body=obj if isinstance(obj,bytes) else json.dumps(obj).encode() if obj is not None else None
        try:
            with OP.open(urllib.request.Request(base+path,body,h,method=method),timeout=10) as r: status,b=r.status,r.read()
        except urllib.error.HTTPError as e: status,b=e.code,e.read()
        if status not in expected: raise RuntimeError(f'Unexpected status {status} on {method} {path.split("?")[0]}')
        return b if raw else json.loads(b) if b else None
    try:
        for _ in range(100):
            try: req('/api/health'); break
            except OSError: time.sleep(.15)
        else: raise RuntimeError('PocketBase did not start')
        yield req
    finally:
        p.terminate();p.wait(timeout=10)
def auth(req): return req('/api/collections/_superusers/auth-with-password','POST',{'identity':email,'password':password})['token']
subprocess.run(args(data)+['superuser','upsert',email,password],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
with backend(data) as req:
    token=auth(req)
    coll=req('/api/collections?filter=name%3D%22probe%22',token=token)['items']
    if not coll:
        req('/api/collections','POST',{'name':'probe','type':'base','fields':[{'name':'marker','type':'text','required':True},{'name':'file','type':'file','maxSelect':1,'maxSize':4096,'protected':True}]},token)
    records=req('/api/collections/probe/records',token=token)['items']
    previous=bool(records)
    if previous: record=records[0]
    else:
        boundary='SyntheticFixtureBoundary'
        marker=secrets.token_hex(16)
        body=(f'--{boundary}\r\nContent-Disposition: form-data; name="marker"\r\n\r\n{marker}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="synthetic.txt"\r\nContent-Type: text/plain\r\n\r\n'.encode()+fixture+f'\r\n--{boundary}--\r\n'.encode())
        record=req('/api/collections/probe/records','POST',body,token,ctype='multipart/form-data; boundary='+boundary)
    record_path=f"/api/collections/probe/records/{record['id']}"
    file_path=f"/api/files/{record['collectionId']}/{record['id']}/{record['file']}"
    def check(req,token):
        r=req(record_path,token=token)
        assert r['marker']==record['marker']
        file_token=req('/api/files/token','POST',{},token)['token']
        assert req(file_path+'?token='+file_token,raw=True)==fixture
        req(file_path,expected=(403,404),raw=True)
    check(req,token)
    name='probe-'+secrets.token_hex(6)+'.zip'
    req('/api/backups','POST',{'name':name},token,expected=(200,204))
    archive=data/'backups'/name
    assert archive.is_file()
    with tempfile.TemporaryDirectory(prefix='pocketbase-restore-') as d:
        with zipfile.ZipFile(archive) as z:
            assert all(not n.startswith('/') and '..' not in pathlib.PurePosixPath(n).parts for n in z.namelist())
            z.extractall(d)
        with backend(pathlib.Path(d)) as restored: check(restored,auth(restored))
    for old in (data/'backups').glob('probe-*.zip'):
        if old!=archive: old.unlink()
    result={'revision':rev,'pocketbase':'0.40.6','synthetic_marker':record['marker'],'persisted_from_previous_boot':previous,'native_backup_restored':True,'protected_fixture_verified':True,'archive_bytes':archive.stat().st_size}
    print(json.dumps(result),flush=True)
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path not in ('/','/health','/robots.txt'): self.send_error(404);return
            body=b'User-agent: *\nDisallow: /\n' if self.path=='/robots.txt' else json.dumps(result).encode()
            self.send_response(200);self.send_header('Content-Type','text/plain' if self.path=='/robots.txt' else 'application/json');self.send_header('X-Robots-Tag','noindex, nofollow');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
        def log_message(self,*args):pass
    http.server.ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','8080'))),Handler).serve_forever()

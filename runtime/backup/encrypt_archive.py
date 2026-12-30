"""Encrypt native PocketBase backup to a separate controlled directory.
No private key on the server. Atomic output, no silent plaintext deletion.
RSA-OAEP wraps a random AES-256-GCM key; streaming authenticated encryption."""
import argparse, hashlib, os, pathlib, re, sqlite3, tempfile, zipfile, stat, json, struct
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
MAGIC=b"LIVRENC1"
OAEP=padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=MAGIC)
def write_encrypted(source, destination, pubkey):
    if source.is_symlink(): raise ValueError('symlink archive refused')
    source=source.resolve(); destination=destination.resolve(); pubkey=pubkey.resolve()
    if not re.fullmatch(r'livr-native-[0-9TZ-]+-[A-Za-z0-9]+\.zip',source.name):
        raise ValueError('unexpected archive name')
    if not source.is_file() or source.is_symlink() or not pubkey.is_file():
        raise ValueError('missing archive or public key')
    if destination==source.parent or destination.is_relative_to(source.parent.parent):
        raise ValueError('encrypted destination must be outside PocketBase data')
    destination.mkdir(parents=True, exist_ok=True, mode=0o700)
    if destination.stat().st_mode & 0o077:
        raise ValueError('destination permissions too broad')
    name=source.name+'.livrenc'; out=destination/name
    if out.exists(): raise ValueError('refusing to overwrite a backup')
    with zipfile.ZipFile(source) as z:
        infos=z.infolist(); names=[i.filename for i in infos]
        if len(infos)>100000 or sum(i.file_size for i in infos)>30*1024**3:
            raise ValueError('archive safety limit')
        if len(set(names))!=len(names) or 'data.db' not in names or any(n in names for n in ('data.db-wal','data.db-shm')):
            raise ValueError('invalid native archive')
        for i in infos:
            pp=pathlib.PurePosixPath(i.filename)
            if pp.is_absolute() or '..' in pp.parts or '\\' in i.filename or stat.S_ISLNK(i.external_attr >> 16):
                raise ValueError('unsafe archive entry')
        if z.testzip(): raise ValueError('CRC mismatch')
        with tempfile.TemporaryDirectory(prefix='livr-db-') as tmp:
            db=pathlib.Path(tmp)/'data.db'
            with z.open('data.db') as inf, db.open('wb') as outf:
                while b:=inf.read(1024*1024):outf.write(b)
            with sqlite3.connect(f'{db.as_uri()}?mode=ro&immutable=1',uri=True) as c:
                if c.execute('PRAGMA integrity_check').fetchall()!=[('ok',)]:raise ValueError('database integrity')
                if c.execute('PRAGMA foreign_key_check').fetchone():raise ValueError('foreign key integrity')
    public=serialization.load_pem_public_key(pubkey.read_bytes())
    if not isinstance(public,rsa.RSAPublicKey) or public.key_size<3072:
        raise ValueError('invalid recovery public key')
    key=os.urandom(32);nonce=os.urandom(12);wrapped=public.encrypt(key,OAEP)
    header=MAGIC+struct.pack(">H",len(wrapped))+wrapped+nonce
    encryptor=Cipher(algorithms.AES(key),modes.GCM(nonce)).encryptor()
    encryptor.authenticate_additional_data(header)
    fd,path=tempfile.mkstemp(dir=destination,prefix='pending-',suffix='.livrenc')
    pending=pathlib.Path(path)
    try:
        with os.fdopen(fd,'wb') as dest, source.open('rb') as src:
            dest.write(header)
            while chunk:=src.read(1024*1024):dest.write(encryptor.update(chunk))
            dest.write(encryptor.finalize());dest.write(encryptor.tag)
            dest.flush();os.fsync(dest.fileno())
        with pending.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
        os.link(pending,out)
        dfd=os.open(destination,os.O_RDONLY);os.fsync(dfd);os.close(dfd)
    finally:pending.unlink(missing_ok=True)
    return {'encrypted':True,'bytes':out.stat().st_size,'sha256':digest,'native_retained':True}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=pathlib.Path);p.add_argument('destination',type=pathlib.Path);p.add_argument('pubkey',type=pathlib.Path);a=p.parse_args()
    try:print(json.dumps(write_encrypted(a.source,a.destination,a.pubkey)))
    except Exception as e:raise SystemExit('Backup encryption failed: '+type(e).__name__)

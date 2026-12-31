"""Livr independent launch candidate; prelaunch is safe and keeps credentials dormant.
Production requires explicit release authorization, separate clean data, and configured providers."""
import json, os, pathlib, re, sqlite3, subprocess, tempfile
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit
ROOT=pathlib.Path(__file__).resolve().parents[2]
EMAIL_SENDER="Editora Livr <notificacoes@envio.editoralivr.com.br>"
def fail(message): raise SystemExit(message)
def run(args,env):
    if subprocess.run(args,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:
        fail("PocketBase preparation failed; separate safe diagnostic required.")
def main():
    env=dict(os.environ); mode=env.get("LIVR_RUNTIME_MODE","prelaunch")
    env["LIVR_PRIVATE_BASELINE_BACKUP"]="false"
    if mode not in ("prelaunch","private_release","release"):fail("Unsupported runtime mode")
    for key in ("SMTP_HOST","SMTP_PASSWORD","SKIP_AI_API_KEY","LIVR_EMAIL_LOOPBACK_TEST","LIVR_HOMOLOGACAO_SINTETICA"):
        if env.get(key):fail("External fallback or synthetic provider forbidden")
    ai=bool(re.fullmatch(r"sk-ant-[A-Za-z0-9_-]+",env.get("ANTHROPIC_API_KEY","")))
    mail=bool(re.fullmatch(r"re_[A-Za-z0-9_-]+",env.get("RESEND_API_KEY","")))
    if mode=="prelaunch":
        # Do not expose the staged credentials to the running app or its hooks.
        env.pop("ANTHROPIC_API_KEY",None);env.pop("RESEND_API_KEY",None)
        for key in ("LIVR_BACKUP_BUCKET_KEY","LIVR_BACKUP_BUCKET_SECRET","LIVR_BACKUP_PUBLIC_KEY_PEM"):env.pop(key,None)
        env.update(LIVR_RAIOX_EXTERNAL_ENABLED="false",LIVR_EMAIL_EXTERNAL_ENABLED="false",
                   LIVR_EMAIL_TRANSPORT="disabled",LIVR_BACKUP_ENABLED="false",
                   LIVR_BACKUP_REMOTE_ENABLED="false",LIVR_RELEASE_APPROVED="false", LIVR_PREVIEW_GUARD_ENABLED="false")
        mark="LIVR_PRELAUNCH_V1";marker_text="Fresh independent pre-launch; never import Skip or test history.\n"
        default_dir="/data/livr-prelaunch"
    elif mode=="private_release":
        # The definitive database stays inaccessible and AI/email unavailable.
        # Optional backup-only mode never authorizes publication or paid providers.
        if any(env.get(k)=="true" for k in ("LIVR_RELEASE_APPROVED","LIVR_RAIOX_EXTERNAL_ENABLED","LIVR_EMAIL_EXTERNAL_ENABLED")):
            fail("Private initialization must not activate external providers or publication")
        backups=env.get("LIVR_BACKUP_ENABLED")=="true"
        remote=env.get("LIVR_BACKUP_REMOTE_ENABLED")=="true"
        if backups!=remote:fail("Private backup requires both flags together")
        for key in ("ANTHROPIC_API_KEY","RESEND_API_KEY"):
            env.pop(key,None)
        if backups:
            public_pem=env.pop("LIVR_BACKUP_PUBLIC_KEY_PEM","").encode()
            if not public_pem:fail("Recovery public key required")
            from cryptography.hazmat.primitives.serialization import load_pem_public_key
            from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
            try:public_key=load_pem_public_key(public_pem)
            except ValueError:fail("Invalid recovery public key")
            if not isinstance(public_key,RSAPublicKey) or public_key.key_size<3072:fail("Recovery RSA key must be at least 3072 bits")
            fd,keyfile=tempfile.mkstemp(prefix="livr-recovery-public-",suffix=".pem")
            with os.fdopen(fd,"wb") as output:output.write(public_pem)
            env["LIVR_BACKUP_PUBLIC_KEY"]=keyfile
            env.setdefault("LIVR_BACKUP_DESTINATION","/data/livr-release-outbox")
            for k in ("LIVR_BACKUP_PUBLIC_KEY","LIVR_BACKUP_DESTINATION","LIVR_BACKUP_BUCKET_ENDPOINT","LIVR_BACKUP_BUCKET_REGION","LIVR_BACKUP_BUCKET_NAME","LIVR_BACKUP_BUCKET_KEY","LIVR_BACKUP_BUCKET_SECRET"):
                if not env.get(k):fail("Backup configuration incomplete")
        else:
            for key in ("LIVR_BACKUP_BUCKET_KEY","LIVR_BACKUP_BUCKET_SECRET","LIVR_BACKUP_PUBLIC_KEY_PEM"):
                env.pop(key,None)
        env.update(LIVR_RAIOX_EXTERNAL_ENABLED="false",LIVR_EMAIL_EXTERNAL_ENABLED="false",
                   LIVR_EMAIL_TRANSPORT="disabled",LIVR_RELEASE_APPROVED="false",
                   LIVR_PREVIEW_GUARD_ENABLED="true",LIVR_PREVIEW_GATE_SHA256="",LIVR_PREVIEW_RECIPIENT="",
                   LIVR_PRIVATE_BASELINE_BACKUP="true" if backups else "false")
        mark="LIVR_RELEASE_V1";marker_text="Independent clean Livr release; no Skip test data imported.\n"
        default_dir="/data/livr-release"
    else:
        if env.get("LIVR_RELEASE_APPROVED")!="true" or env.get("LIVR_RAIOX_EXTERNAL_ENABLED")!="true" or env.get("LIVR_EMAIL_EXTERNAL_ENABLED")!="true":
            fail("External provider activation requires explicit release approval")
        if not ai or not mail or env.get("RESEND_FROM")!=EMAIL_SENDER:fail("Provider configuration incomplete")
        try: cap=Decimal(env.get("LIVR_RAIOX_DAILY_USD",""))
        except InvalidOperation:fail("Explicit approved USD daily cap required")
        if not cap.is_finite() or cap<=0:fail("Explicit approved USD daily cap required")
        site=urlsplit(env.get("SITE_URL",""));railway_domain=env.get("RAILWAY_PUBLIC_DOMAIN","")
        if not (site.scheme=="https" and site.netloc in ("editoralivr.com.br","www.editoralivr.com.br",railway_domain) and (site.netloc in ("editoralivr.com.br","www.editoralivr.com.br") or bool(re.fullmatch(r"[a-z0-9][a-z0-9-]{0,125}\.up\.railway\.app",railway_domain))) and site.path in ("","/") and not (site.username or site.password or site.query or site.fragment)):
            fail("SITE_URL must be the authorized HTTPS public domain")
        preview=site.netloc==railway_domain and site.netloc not in ("editoralivr.com.br","www.editoralivr.com.br")
        if preview:
            if cap>Decimal("0.20") or not re.fullmatch(r"[a-f0-9]{64}",env.get("LIVR_PREVIEW_GATE_SHA256","")) or not re.fullmatch(r"[^@\s]+@[^@\s]+",env.get("LIVR_PREVIEW_RECIPIENT","")):
                fail("Protected preview requires gate, recipient and maximum USD 0.20")
            env.update(LIVR_PREVIEW_GUARD_ENABLED="true",LIVR_BACKUP_ENABLED="false",LIVR_BACKUP_REMOTE_ENABLED="false",LIVR_BACKUP_DESTINATION="/data/livr-validation-proof")
        else:
            if env.get("LIVR_PREVIEW_GATE_SHA256") or env.get("LIVR_PREVIEW_RECIPIENT"):fail("Remove preview credentials before publication")
            env["LIVR_PREVIEW_GUARD_ENABLED"]="false"
            if env.get("LIVR_BACKUP_ENABLED")!="true" or env.get("LIVR_BACKUP_REMOTE_ENABLED")!="true":fail("Independent backup must be enabled before release")
        public_pem=env.pop("LIVR_BACKUP_PUBLIC_KEY_PEM","").encode()
        if not public_pem:fail("Recovery public key required")
        from cryptography.hazmat.primitives.serialization import load_pem_public_key
        from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
        try:public_key=load_pem_public_key(public_pem)
        except ValueError:fail("Invalid recovery public key")
        if not isinstance(public_key,RSAPublicKey) or public_key.key_size<3072:fail("Recovery RSA key must be at least 3072 bits")
        fd,keyfile=tempfile.mkstemp(prefix="livr-recovery-public-",suffix=".pem")
        with os.fdopen(fd,"wb") as output:output.write(public_pem)
        env["LIVR_BACKUP_PUBLIC_KEY"]=keyfile
        env.setdefault("LIVR_BACKUP_DESTINATION","/data/livr-release-outbox")
        for k in ("LIVR_BACKUP_PUBLIC_KEY","LIVR_BACKUP_DESTINATION","LIVR_BACKUP_BUCKET_ENDPOINT","LIVR_BACKUP_BUCKET_REGION","LIVR_BACKUP_BUCKET_NAME","LIVR_BACKUP_BUCKET_KEY","LIVR_BACKUP_BUCKET_SECRET"):
            if not env.get(k):fail("Backup configuration incomplete")
        env.update(LIVR_EMAIL_TRANSPORT="resend")
        mark="LIVR_RELEASE_V1";marker_text="Independent clean Livr release; no Skip test data imported.\n"
        default_dir="/data/livr-release"
        if preview:
            mark="LIVR_VALIDATION_V1";marker_text="Disposable protected validation; no production reuse.\n"
            default_dir="/data/livr-validation"
    pb=pathlib.Path(env.get("LIVR_PB_BIN",ROOT/"pocketbase_bin"))
    hooks=pathlib.Path(env.get("LIVR_HOOKS_DIR",ROOT/"pocketbase/hooks"))
    migrations=pathlib.Path(env.get("LIVR_MIGRATIONS_DIR",ROOT/"synthetic-migrations"))
    if not pb.is_file() or not hooks.is_dir() or not migrations.is_dir():fail("Runtime components missing")
    data=pathlib.Path(env.get("LIVR_DATA_DIR",default_dir))
    if mode in ("release","private_release") and data==pathlib.Path("/data/livr-prelaunch"):fail("Refusing prelaunch data reuse")
    if (mode=="private_release" or (mode=="release" and not preview)) and data==pathlib.Path("/data/livr-validation"):fail("Refusing validation data reuse")
    if mode=="release" and preview and data==pathlib.Path("/data/livr-release"):fail("Refusing production data reuse in preview")
    data.mkdir(parents=True,exist_ok=True,mode=0o700)
    marker=data/mark
    if not marker.exists():
        if any(data.iterdir()):fail("Refusing unknown database or prelaunch-to-release data reuse")
        marker.write_text(marker_text);marker.chmod(0o600)
    elif marker.read_text()!=marker_text:fail("Volume marker invalid")
    email=env.pop("LIVR_BOOTSTRAP_ADMIN_EMAIL","");password=env.pop("LIVR_BOOTSTRAP_ADMIN_PASSWORD","")
    env.update(APP_ENV="producao",APO_AUDIO_EMAIL_ENABLED="false",
               LIVR_DOCUMENTS_EXTRACTOR=str(ROOT/"runtime/extract_document.py"),
               LIVR_BACKUP_ENCRYPTOR=str(ROOT/"runtime/backup/encrypt_archive.py"),
               LIVR_BACKUP_PUBLISHER=str(ROOT/"runtime/backup-stage3/publish_encrypted.py"))
    args=[str(pb),f"--dir={data}",f"--hooksDir={hooks}",f"--migrationsDir={migrations}"]
    run(args+["migrate","up"],env)
    with sqlite3.connect(data/"data.db") as conn:
        existing=conn.execute("SELECT COUNT(*) FROM _superusers").fetchone()[0]
        if mode=="release" and preview:
            conn.execute("CREATE TABLE IF NOT EXISTS livr_preview_mail_budget (id INTEGER PRIMARY KEY CHECK(id=1), used INTEGER NOT NULL CHECK(used BETWEEN 0 AND 4))")
            conn.execute("INSERT OR IGNORE INTO livr_preview_mail_budget (id,used) VALUES (1,0)")
    if not existing:
        if "@" not in email or len(password)<24:fail("Fresh volume needs secure admin bootstrap")
        if mode in ("release","private_release") and email.endswith("@example.invalid"):fail("Synthetic admin forbidden in release")
        run(args+["superuser","upsert",email,password],env)
    elif email or password:fail("Remove bootstrap secrets after initialization")
    del email,password
    print("LIVR_RUNTIME_CONFIGURATION "+json.dumps({"mode":mode,"claude_key_present":ai,"resend_key_present":mail,"external_enabled":mode=="release"}),flush=True)
    port=int(os.environ.get("PORT","8080"));bind=os.environ.get("LIVR_BIND_HOST","0.0.0.0")
    if not 1<=port<=65535 or bind not in ("127.0.0.1","0.0.0.0"):fail("Invalid bind/PORT")
    os.execve(str(pb),args+["serve",f"--http={bind}:{port}",f"--publicDir={ROOT}/dist","--hooksWatch=false"],env)
if __name__=="__main__":main()

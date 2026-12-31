"""Isolated, non-transactional SAD evaluator. Never starts on live data."""
import json,os,pathlib,subprocess
ROOT=pathlib.Path('/app')
if os.environ.get('LIVR_AUDIT_ISOLATED')!='true':raise SystemExit('SAD isolation not authorized')
if os.environ.get('RAILWAY_SERVICE_NAME','livr-hml')!='livr-hml':raise SystemExit('Wrong Railway service for SAD')
env={k:v for k,v in os.environ.items() if not k.startswith(('ANTHROPIC_','RESEND_','LIVR_BACKUP_','LIVR_BUCKET_','SMTP_','SKIP_')) and k not in ('LIVR_BOOTSTRAP_ADMIN_EMAIL','LIVR_BOOTSTRAP_ADMIN_PASSWORD','LIVR_HOMOLOGACAO_SINTETICA','LIVR_EMAIL_LOOPBACK_TEST')}
env.update(LIVR_RUNTIME_MODE='prelaunch',APP_ENV='producao',LIVR_RELEASE_APPROVED='false',LIVR_PREVIEW_GUARD_ENABLED='false',LIVR_RAIOX_EXTERNAL_ENABLED='false',LIVR_EMAIL_TRANSPORT='disabled',LIVR_EMAIL_EXTERNAL_ENABLED='false',LIVR_BACKUP_ENABLED='false',LIVR_BACKUP_REMOTE_ENABLED='false',APO_AUDIO_EMAIL_ENABLED='false',LIVR_DOCUMENTS_EXTRACTOR='/app/runtime/extract_document.py')
data=pathlib.Path('/data/livr-auditoria-sad'); data.mkdir(mode=0o700,parents=True,exist_ok=True)
marker=data/'SAD_SYNTHETIC_ONLY'
if not marker.exists():
    if any(data.iterdir()):raise SystemExit('Refusing unknown SAD database')
    marker.write_text('SAD synthetic-only evaluator. No production data.\n');marker.chmod(0o600)
elif marker.read_text()!='SAD synthetic-only evaluator. No production data.\n':raise SystemExit('Invalid SAD isolation marker')
args=['/app/pocketbase_bin',f'--dir={data}','--hooksDir=/app/pocketbase/hooks','--migrationsDir=/app/synthetic-migrations']
if subprocess.run(args+['migrate','up'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:raise SystemExit('SAD preparation failed; private diagnosis required')
env.pop('LIVR_AUDIT_AUTHOR_PASSWORD',None);env.pop('LIVR_AUDIT_EDITOR_PASSWORD',None)
print('LIVR_SAD_ISOLATED '+json.dumps({'external_ia':False,'external_email':False,'write_transactions':False,'synthetic_only':True}),flush=True)
port=int(env.get('PORT','8080'))
if not 1<=port<=65535:raise SystemExit('Invalid port')
os.execve(args[0],args+['serve',f'--http=0.0.0.0:{port}','--publicDir=/app/dist','--hooksWatch=false'],env)

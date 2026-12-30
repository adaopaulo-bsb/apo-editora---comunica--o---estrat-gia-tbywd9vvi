"""Independent pre-launch runtime. Fail closed; no external AI, SMTP or HTTPS mail.
Only a fresh/marked volume is accepted. Do not expose this build publicly."""
import os, pathlib, sqlite3, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
MARK = "LIVR_PRELAUNCH_V1"
def fail(message):
    raise SystemExit(message)
def run(args, env):
    # Never emit a command line or PB bootstrap output containing credentials.
    if subprocess.run(args, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
        fail("PocketBase preparation failed; inspect using a separate safe diagnostic.")

def main():
    if os.environ.get("LIVR_RUNTIME_MODE") != "prelaunch":
        fail("LIVR_RUNTIME_MODE must be prelaunch; production is not enabled.")
    for key in ("ANTHROPIC_API_KEY","RESEND_API_KEY","SMTP_HOST","SMTP_PASSWORD","SKIP_AI_API_KEY","LIVR_EMAIL_LOOPBACK_TEST","LIVR_HOMOLOGACAO_SINTETICA"):
        if os.environ.get(key):
            fail("External or synthetic provider configuration forbidden in prelaunch.")
    pb = pathlib.Path(os.environ.get("LIVR_PB_BIN", ROOT / "pocketbase_bin"))
    hooks = pathlib.Path(os.environ.get("LIVR_HOOKS_DIR", ROOT / "pocketbase/hooks"))
    migrations = pathlib.Path(os.environ.get("LIVR_MIGRATIONS_DIR", ROOT / "synthetic-migrations"))
    if not pb.is_file() or not hooks.is_dir() or not migrations.is_dir():
        fail("Required runtime components missing.")
    data = pathlib.Path(os.environ.get("LIVR_DATA_DIR", "/data/livr-prelaunch"))
    data.mkdir(parents=True, exist_ok=True, mode=0o700)
    marker = data / MARK
    if not marker.exists():
        if any(data.iterdir()):
            fail("Refusing unknown volume, including Skip backups and test databases.")
        marker.write_text("Fresh independent pre-launch; never import Skip or test history.\n")
        marker.chmod(0o600)
    elif marker.read_text() != "Fresh independent pre-launch; never import Skip or test history.\n":
        fail("Volume marker invalid.")
    clean_env = dict(os.environ)
    email = clean_env.pop("LIVR_BOOTSTRAP_ADMIN_EMAIL", "")
    password = clean_env.pop("LIVR_BOOTSTRAP_ADMIN_PASSWORD", "")
    clean_env.update(APP_ENV="producao", LIVR_EMAIL_TRANSPORT="disabled",
                     APO_AUDIO_EMAIL_ENABLED="false",
                     LIVR_DOCUMENTS_EXTRACTOR=str(ROOT/"runtime/extract_document.py"))
    args = [str(pb), f"--dir={data}", f"--hooksDir={hooks}", f"--migrationsDir={migrations}"]
    run(args+["migrate","up"], clean_env)
    with sqlite3.connect(data/"data.db") as conn:
        existing = conn.execute("SELECT COUNT(*) FROM _superusers").fetchone()[0]
    if not existing:
        if "@" not in email or len(password) < 24:
            fail("Fresh volume needs securely supplied admin email and strong bootstrap password.")
        run(args+["superuser","upsert",email,password],clean_env)
    elif email or password:
        # Existing volume must never silently reset or overwrite admin credentials.
        fail("Bootstrap secrets must be removed after initial setup.")
    del email,password
    port = int(os.environ.get("PORT","8080"))
    if not 1 <= port <= 65535:
        fail("Invalid PORT.")
    bind = os.environ.get("LIVR_BIND_HOST","0.0.0.0")
    if bind not in ("0.0.0.0","127.0.0.1"):
        fail("Invalid bind host.")
    os.execve(str(pb),args+["serve",f"--http={bind}:{port}",f"--publicDir={ROOT}/dist","--hooksWatch=false"],clean_env)
if __name__ == "__main__":
    main()

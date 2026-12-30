"""Publish ONLY authenticated ciphertext output from Livr encryptor to private S3.
No private key, no data/credential logs. Immutable part keys; manifest last. Retry safe."""
from __future__ import annotations
import datetime as dt, fcntl, hashlib, json, os, pathlib, re, stat, tempfile
from urllib.parse import urlsplit

MAGIC = b"LIVRENC1"
PREFIX = "livr-backups/v1/"
CHUNK = 16 * 1024 * 1024
MAX_ARCHIVE = 1024 * 1024 * 1024
NAME_RE = re.compile(r"livr-native-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z)-[A-Za-z0-9]{8,40}\.zip\.livrenc")
HEX_RE = re.compile(r"[a-f0-9]{64}")

def canonical_json(data):
    return (json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=True) + "\n").encode()

def err_code(exc):
    resp = getattr(exc, "response", {})
    return str(resp.get("Error", {}).get("Code", "")) if isinstance(resp, dict) else ""

def get_if_present(client, bucket, key):
    try:
        return client.get_object(Bucket=bucket, Key=key)
    except Exception as exc:
        if err_code(exc) in {"404", "NoSuchKey", "NotFound"}:
            return None
        raise

def verify_object(result, expected_bytes, expected_sha):
    if int(result["ContentLength"]) != expected_bytes:
        raise ValueError("remote_size_mismatch")
    stream = result["Body"]
    h = hashlib.sha256()
    n = 0
    try:
        while True:
            b = stream.read(1024 * 1024)
            if not b:
                break
            n += len(b)
            if n > expected_bytes:
                raise ValueError("remote_size_mismatch")
            h.update(b)
    finally:
        stream.close()
    if n != expected_bytes or h.hexdigest() != expected_sha:
        raise ValueError("remote_hash_mismatch")

def put_verified(client, bucket, key, payload, content_type):
    digest = hashlib.sha256(payload).hexdigest()
    existing = get_if_present(client, bucket, key)
    if existing is None:
        # Fail closed if provider does not support atomic create-only write.
        # Do not replace the conditional operation with an overwrite.
        try:
            client.put_object(Bucket=bucket, Key=key, Body=payload,
                              ContentType=content_type, Metadata={"sha256": digest},
                              IfNoneMatch="*")
        except Exception as exc:
            if err_code(exc) not in {"412", "PreconditionFailed", "409", "ConditionalRequestConflict"}:
                raise
        existing = get_if_present(client, bucket, key)
        if existing is None:
            raise ValueError("remote_missing_after_write")
    verify_object(existing, len(payload), digest)
    return digest

def secure_path(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("unsafe_source")
    st = path.stat()
    if st.st_mode & 0o077 or not stat.S_ISREG(st.st_mode):
        raise ValueError("unsafe_permissions")
    if not NAME_RE.fullmatch(path.name):
        raise ValueError("not_livr_ciphertext")
    if not 400 < st.st_size <= MAX_ARCHIVE:
        raise ValueError("archive_capacity_limit")
    return st

def publish_one(client, bucket, path, chunk_bytes=CHUNK):
    if not (1 <= chunk_bytes <= CHUNK):
        raise ValueError("bad_chunk_size")
    st = secure_path(path)
    recovered = NAME_RE.fullmatch(path.name)
    created_at = dt.datetime.strptime(recovered.group(1), "%Y-%m-%dT%H-%M-%SZ").replace(tzinfo=dt.timezone.utc)
    base = PREFIX + path.name + "/"
    manifest_key = base + "manifest.json"
    parts, h, n = [], hashlib.sha256(), 0
    with path.open("rb") as fd:
        if fd.read(len(MAGIC)) != MAGIC:
            raise ValueError("not_livr_ciphertext")
        fd.seek(0)
        while payload := fd.read(chunk_bytes):
            h.update(payload)
            n += len(payload)
            if n > MAX_ARCHIVE:
                raise ValueError("archive_capacity_limit")
            part_key = base + "part-%06d.bin" % (len(parts) + 1)
            digest = put_verified(client, bucket, part_key, payload, "application/octet-stream")
            parts.append({"key": part_key, "bytes": len(payload), "sha256": digest})
        post = os.fstat(fd.fileno())
        if (st.st_ino, st.st_size, st.st_mtime_ns) != (post.st_ino, post.st_size, post.st_mtime_ns) or n != st.st_size:
            raise ValueError("ciphertext_changed_during_publish")
    manifest = {"format": "livr-encrypted-chunks-v1", "archive": path.name,
                "created_at": created_at.isoformat().replace("+00:00", "Z"),
                "bytes": n, "sha256": h.hexdigest(), "parts": parts}
    # Written ONLY after all remote parts have been downloaded and hash-verified.
    put_verified(client, bucket, manifest_key, canonical_json(manifest), "application/json")
    return manifest

def build_client():
    import boto3
    from botocore.config import Config
    endpoint = os.environ["LIVR_BACKUP_BUCKET_ENDPOINT"]
    url = urlsplit(endpoint)
    if url.scheme != "https" or url.username or url.password or url.query or url.fragment or url.path not in {"", "/"}:
        raise ValueError("unsafe_bucket_endpoint")
    host = url.hostname or ""
    if host != "storageapi.dev" and not host.endswith(".storageapi.dev"):
        raise ValueError("unexpected_bucket_host")
    return boto3.client(
        "s3", endpoint_url=endpoint, region_name=os.environ["LIVR_BACKUP_BUCKET_REGION"],
        aws_access_key_id=os.environ["LIVR_BACKUP_BUCKET_KEY"],
        aws_secret_access_key=os.environ["LIVR_BACKUP_BUCKET_SECRET"],
        config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"},
                      connect_timeout=10, read_timeout=35, retries={"max_attempts": 2, "mode": "standard"}),
    )

def run():
    if os.environ.get("LIVR_BACKUP_REMOTE_ENABLED") != "true":
        print('{"status":"disabled"}')
        return
    outbox = pathlib.Path(os.environ["LIVR_BACKUP_DESTINATION"])
    if outbox.is_symlink() or not outbox.is_dir() or outbox.stat().st_mode & 0o077:
        raise ValueError("unsafe_outbox")
    lock = os.open(outbox / ".publish.lock", os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    try:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print('{"status":"already_running"}')
            return
        staged = 0
        failures = 0
        client = build_client()
        bucket = os.environ["LIVR_BACKUP_BUCKET_NAME"]
        for p in sorted(outbox.glob("livr-native-*.zip.livrenc")):
            # Local upload proof marker is written only after full part and manifest roundtrip.
            marker = p.with_name(p.name + ".bucket-verified")
            try:
                st = secure_path(p)
                if marker.exists():
                    if marker.is_symlink() or marker.stat().st_mode & 0o077:
                        raise ValueError("unsafe_marker")
                    proof = json.loads(marker.read_text())
                    remote = get_if_present(client, bucket, PREFIX + p.name + "/manifest.json")
                    if (proof.get("bytes") == st.st_size and proof.get("mtime_ns") == st.st_mtime_ns and
                        remote is not None):
                        verify_object(remote, proof["manifest_bytes"], proof["manifest_sha256"])
                        continue
                    if remote is not None:
                        remote["Body"].close()
                    # A marker without the remote manifest cannot certify success. Require an
                    # operator to investigate; do not silently overwrite/remove the marker.
                    raise ValueError("stale_backup_marker")
                proof = publish_one(client, bucket, p)
                manifest = canonical_json(proof)
                fd, temporary = tempfile.mkstemp(prefix=".pending-marker-",dir=outbox)
                temporary = pathlib.Path(temporary)
                try:
                    with os.fdopen(fd, "wb") as f:
                        f.write(canonical_json({"sha256": proof["sha256"], "bytes": proof["bytes"],
                                                 "mtime_ns": st.st_mtime_ns,
                                                 "manifest_bytes": len(manifest),
                                                 "manifest_sha256": hashlib.sha256(manifest).hexdigest()}))
                        f.flush()
                        os.fsync(f.fileno())
                    os.link(temporary, marker)
                    dfd=os.open(outbox,os.O_RDONLY);os.fsync(dfd);os.close(dfd)
                finally:
                    temporary.unlink(missing_ok=True)
                staged += 1
            except Exception:
                failures += 1
        print(json.dumps({"status":"bucket_verified" if not failures else "retry_required",
                          "new_archives":staged, "failures":failures}))
        if failures:
            raise SystemExit(1)
    finally:
        os.close(lock)

if __name__ == "__main__":
    try:
        run()
    except Exception as exc:
        # Exceptions from SDK may contain credentials, keys, URLs; never include messages.
        raise SystemExit("Backup remote failed: " + type(exc).__name__)

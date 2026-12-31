// Candidate daily job. Remains disabled until explicitly configured; no plaintext export.
cronAdd('livrBackupIndependent', '15 5 * * *', function() {
  if ($os.getenv('LIVR_BACKUP_ENABLED') !== 'true') return
  const script = String($os.getenv('LIVR_BACKUP_ENCRYPTOR') || '')
  const destination = String($os.getenv('LIVR_BACKUP_DESTINATION') || '')
  const pubkey = String($os.getenv('LIVR_BACKUP_PUBLIC_KEY') || '')
  if (!script || !destination || !pubkey) throw new Error('backup_not_configured')
  const stamp = new Date().toISOString().replace(/[:.]/g,'-').replace(/-\d+Z$/,'Z')
  const name = 'livr-native-' + stamp + '-' + $security.randomString(12) + '.zip'
  $app.createBackup(new Context(), name)
  const cmd = $os.cmd('python3', script, $app.dataDir() + '/backups/' + name, destination, pubkey)
  try {
    const proof = JSON.parse(toString(cmd.output()))
    if (!proof.encrypted || !proof.bytes || !proof.sha256) throw new Error('backup_missing_proof')
    console.log('LIVR_BACKUP_ENCRYPTED: verified archive and encrypted copy created')
  } catch (_) {
    // Keep native archive for recovery; no false success or deletion.
    throw new Error('backup_encryption_failed')
  }
})

// One-time definitive baseline, while all app routes and AI/email stay blocked.
// A durable claim prevents recurring copies if an operation fails; daily backup
// and publisher are unchanged. Failure is logged, never treated as success.
cronAdd('livrBackupPrivateBaseline', '* * * * *', function() {
  if ($os.getenv('LIVR_RUNTIME_MODE') !== 'private_release' ||
      $os.getenv('LIVR_PRIVATE_BASELINE_BACKUP') !== 'true' ||
      $os.getenv('LIVR_BACKUP_ENABLED') !== 'true' ||
      $os.getenv('LIVR_BACKUP_REMOTE_ENABLED') !== 'true') return
  const script = String($os.getenv('LIVR_BACKUP_ENCRYPTOR') || '')
  const destination = String($os.getenv('LIVR_BACKUP_DESTINATION') || '')
  const pubkey = String($os.getenv('LIVR_BACKUP_PUBLIC_KEY') || '')
  const publisher = String($os.getenv('LIVR_BACKUP_PUBLISHER') || '')
  if (!script || !destination || !pubkey || !publisher) throw new Error('baseline_not_configured')
  const marker = $app.dataDir() + '/LIVR_BASELINE_CLAIM_V1'
  const claim = $os.cmd('python3', '-c', 'import pathlib,sys; p=pathlib.Path(sys.argv[1]);\ntry:\n with p.open("x") as f: f.write("claimed\\n")\n p.chmod(0o600); print("claimed")\nexcept FileExistsError: print("existing")', marker)
  if (toString(claim.output()).trim() !== 'claimed') return
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g,'-').replace(/-\d+Z$/,'Z')
    const name = 'livr-native-' + stamp + '-' + $security.randomString(12) + '.zip'
    $app.createBackup(new Context(), name)
    const proof = JSON.parse(toString($os.cmd('python3', script, $app.dataDir() + '/backups/' + name, destination, pubkey).output()))
    if (!proof.encrypted || !proof.bytes || !proof.sha256) throw new Error('baseline_encryption_missing')
    console.log('LIVR_BASELINE_ENCRYPTED: definitive database archive encrypted and verified')
    const remote = JSON.parse(toString($os.cmd('python3', publisher).output()))
    if (remote.status !== 'bucket_verified' || remote.new_archives < 1) throw new Error('baseline_publish_pending')
    console.log('LIVR_BASELINE_BUCKET_VERIFIED: definitive encrypted archive manifest published')
  } catch (_) {
    // No repeated snapshot generation: retain local files; publisher retry will
    // pick up any encrypted archive. The operator checks the actual manifest.
    throw new Error('baseline_backup_needs_review')
  }
})

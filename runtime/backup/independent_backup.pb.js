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

// Retry publisher for independent Livr backups; deliberately disabled by default.
// The existing native job creates and encrypts the backup; this job does NOT read native ZIPs.
cronAdd('livrBackupPublishRemote', '*/20 * * * *', function() {
  if ($os.getenv('LIVR_BACKUP_ENABLED') !== 'true' ||
      $os.getenv('LIVR_BACKUP_REMOTE_ENABLED') !== 'true') return
  const publisher = String($os.getenv('LIVR_BACKUP_PUBLISHER') || '')
  if (!publisher) throw new Error('backup_remote_not_configured')
  try {
    const cmd = $os.cmd('python3', publisher)
    const proof = JSON.parse(toString(cmd.output()))
    if (proof.status !== 'bucket_verified' && proof.status !== 'already_running')
      throw new Error('backup_remote_needs_retry')
    if (proof.new_archives > 0) console.log('LIVR_BACKUP_BUCKET_VERIFIED: encrypted archive manifest published')
  } catch (_) {
    // No private URLs, secrets or ciphertext; retain all local copies.
    throw new Error('backup_remote_needs_retry')
  }
})

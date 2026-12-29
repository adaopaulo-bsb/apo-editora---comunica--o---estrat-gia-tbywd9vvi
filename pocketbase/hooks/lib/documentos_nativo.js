// Native PocketBase local storage only. No command shell or network. Fail closed on unsupported files.
module.exports.extrair = function(app, record, field) {
  const name = String(record.getString(field) || '')
  const key = String(record.baseFilesPath()).split('/')
  if (key.length !== 2 || !name) throw new Error('documento_indisponivel')
  const segments = key.concat([name]);
  if (segments.some(s => !/^[A-Za-z0-9_.-]+$/.test(s) || s === '.' || s === '..')) throw new Error('documento_invalido')
  const script = $os.getenv('LIVR_DOCUMENTS_EXTRACTOR')
  if (!script) throw new Error('conversor_indisponivel')
  const cmd = $os.cmd('python3', script, app.dataDir() + '/storage', ...segments)
  return toString(cmd.output())
}

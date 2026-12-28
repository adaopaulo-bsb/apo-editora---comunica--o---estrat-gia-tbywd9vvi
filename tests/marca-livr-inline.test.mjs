import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(path,'utf8')
test('marca tipográfica usa texto Livr e símbolo decorativo inseparável, sem controle',()=>{
 const component=read('src/components/MarcaLivr.tsx')
 assert.match(component,/inline-block whitespace-nowrap/)
 assert.match(component,/Livr\s*<svg/)
 assert.match(component,/aria-hidden="true"/)
 assert.match(component,/focusable="false"/)
 assert.match(component,/pointer-events-none/)
 assert.match(component,/h-\[1em\]/)
 assert.match(component,/circle[^>]*fill="#FFC727"/)
 assert.match(component,/stroke="#141414"/)
 assert.match(component,/stroke="var\(--livr-ondas, #141414\)"/)
 assert.match(read('src/components/pop.tsx'),/--livr-ondas:#FFC727/)
 assert.match(read('src/components/Layout.tsx'),/--livr-ondas:#FFC727/)
 assert.doesNotMatch(component,/onClick|tabIndex|role="button"|<button|<title|aria-label=/)
 assert.match(component,/texto\s*\.split\(/)
})
test('ocorrências editoriais estáticas e privadas conhecidas usam o componente',()=>{
 for(const [file,count] of [
  ['src/pages/Home.tsx',5],
  ['src/pages/AudiolivrosComoFunciona.tsx',4],
  ['src/pages/OrcamentoAudiolivros.tsx',2],
  ['src/pages/Acessibilidade.tsx',1],
  ['src/pages/RaioX.tsx',3],
  ['src/components/ContaComStorage.tsx',1],
  ['src/components/ApoAudio.tsx',1],
 ]) assert.equal((read(file).match(/<MarcaLivr\s*\/>/g)||[]).length,count,file)
 assert.match(read('src/pages/Home.tsx'),/<TextoLivr texto=\{dados.texto\}/)
 assert.match(read('src/components/Layout.tsx'),/<TextoLivr texto=\{MARCA.audiolivros\}/)
})
test('opção nativa, documento e nome acessível mantêm texto literal; logo não duplica símbolo',()=>{
 assert.match(read('src/pages/RaioX.tsx'),/'Publicar com a APO'/)
 assert.match(read('src/pages/RaioX.tsx'),/value=\{g\}.*Publicar com a Editora Livr/s)
 assert.match(read('src/components/ApoAudio.tsx'),/aria-label="Livr Audiolivros"/)
 assert.match(read('src/components/Layout.tsx'),/src=\{MARCA.logoNegativo\}\s+alt=\{MARCA.nome\}/)
 assert.match(read('src/lib/htmlRaioX.ts'),/EDITORA LIVR · ANÁLISE PRÉVIA/)
 assert.match(read('src/lib/pdfRaioX.ts'),/EDITORA LIVR · ANÁLISE PRÉVIA/)
 assert.match(read('src/lib/orcamentoAudiolivro.ts'),/EDITORA LIVR — RESUMO/)
 assert.match(read('src/lib/identidade.ts'),/nome: 'Editora Livr'/)
})

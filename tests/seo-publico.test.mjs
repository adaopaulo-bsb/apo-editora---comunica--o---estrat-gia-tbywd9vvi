import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DOMINIO_PUBLICO, metaPublica } from '../src/lib/seoPublico.ts'
const routes = ['/', '/acessibilidade', '/audiolivros/como-funciona', '/audiolivros/orcamento', '/raio-x']
const read = path => readFileSync(path,'utf8')

test('canonical e títulos únicos das cinco rotas públicas no domínio Livr', () => {
  assert.equal(DOMINIO_PUBLICO,'https://editoralivr.com.br')
  const metas=routes.map(metaPublica)
  assert.deepEqual(metas.map(m=>m.canonical),routes.map(r=>DOMINIO_PUBLICO+r))
  assert.equal(new Set(metas.map(m=>m.titulo)).size,5)
  assert.equal(new Set(metas.map(m=>m.descricao)).size,5)
  assert.equal(metaPublica('/audiolivros/orcamento/').canonical,DOMINIO_PUBLICO+'/audiolivros/orcamento')
})
test('identificadores, query, token, rotas privadas ou desconhecidas não são canonicalizadas', () => {
  for (const path of ['/minha-area','/minha-area/obra/segredo','/editor','/editor/obra/id-ficticio','/_','/verify-email','/verificar/token-ficticio','/raio-x?token=ficticio','/audiolivros/orcamento#fragmento','/pagina-inexistente','//outro-dominio.invalid','/constructor','/__proto__']) assert.equal(metaPublica(path),null,path)
})
test('HTML inicial não entrega canonical fixa conflitante; imagens públicas usam domínio Livr',()=>{
 const html=read('index.html')
 assert.doesNotMatch(html,/rel="canonical"|property="og:url"|apoeditora\.com\.br/)
 assert.match(html,/property="og:image" content="https:\/\/editoralivr\.com\.br\/og-image\.png"/)
 assert.match(html,/name="twitter:image" content="https:\/\/editoralivr\.com\.br\/og-image\.png"/)
 assert.match(html,/APO Comunicação &amp; Estratégia/)
})
test('sitemap só contém as cinco canônicas públicas e robots preserva regras existentes',()=>{
 const xml=read('public/sitemap.xml')
 assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),routes.map(r=>DOMINIO_PUBLICO+r))
 const robots=read('public/robots.txt')
 assert.match(robots,/User-agent: \*\nAllow: \/\nDisallow: \/editor\nDisallow: \/minha-area/)
 assert.match(robots,/Sitemap: https:\/\/editoralivr\.com\.br\/sitemap\.xml/)
})

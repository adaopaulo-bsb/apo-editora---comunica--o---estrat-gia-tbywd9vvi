const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm')
const source=fs.readFileSync('pocketbase/hooks/apo_orcamentos.js','utf8')
const i=source.indexOf('  function calcular('),f=source.indexOf('  function notificar(',i)
const calc=vm.runInNewContext('const MAX=1000000000; const pareceres=["parecer_ate_60k","parecer_60k_120k","parecer_acima_120k"]; const preparos=["preparacao_nivel_1","preparacao_nivel_2","preparacao_nivel_3"]; const extras=["diagramacao","capa","ebook_epub","impressao","isbn_ficha"]; const inteiro=(v,min,max)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max; '+source.slice(i,f)+';calcular')
const linha=(codigo,unidade,min,max,tipo='faixa')=>({codigo,unidade,min,max,tipo,nome:codigo,id:codigo,cotacao:tipo==='cotacao'})
const cat=[linha('preparacao_nivel_1','mil_palavras',2000,3000),linha('preparacao_nivel_2','mil_palavras',3500,5000),linha('preparacao_nivel_3','mil_palavras',6000,9000),linha('parecer_ate_60k','fixo',35000,55000),linha('parecer_60k_120k','fixo',55000,80000),linha('parecer_acima_120k','fixo',80000,null,'a_partir'),linha('diagramacao','pagina',400,600),linha('capa','projeto',40000,65000),linha('ebook_epub','projeto',15000,30000),linha('impressao','exemplar',null,null,'cotacao')]
const calcular=(servicos,palavras,extra={})=>calc({servicos,palavras,caracteres:0,paginas:160,exemplares:100,...extra},cat,{metodologia:'v2_palavras',raioX:'ficticio',contratados:[]})
test('cada palavra proporcional: sem ceil, arredondamento financeiro uma vez',()=>{
 for(const w of [1,999,1000,1001,12345,35000,50000,120001,100001,5000000])
  for(const [n,min,max] of [[1,2000,3000],[2,3500,5000],[3,6000,9000]]){
   const p=calcular(['preparacao_nivel_'+n],w);assert.equal(p.itens[0].quantidade,w);assert.equal(p.itens[0].baseQuantidade,1000);assert.equal(p.minimo,Math.round(w*min/1000));assert.equal(p.maximo,Math.round(w*max/1000))
  }
 assert.equal(calcular(['preparacao_nivel_2'],12345).minimo,43208)
 for(const w of [0,-1,1.5,'1000',5000001])assert.throws(()=>calcular(['preparacao_nivel_1'],w))
})
test('faixas do parecer inclusivas; acima de 120 mil sem teto',()=>{
 for(const [w,c] of [[60000,'parecer_ate_60k'],[60001,'parecer_60k_120k'],[120000,'parecer_60k_120k'],[120001,'parecer_acima_120k']])
  assert.equal(calcular(['parecer'],w).itens[0].codigo,c)
 const p=calcular(['parecer'],120001);assert.equal(p.minimo,80000);assert.equal(p.maximo,null);assert.equal(p.pendentes,1)
})
test('diagramação por página final, especial sob consulta, capa e EPUB por projeto',()=>{
 const p=calcular(['diagramacao','capa','ebook_epub'],35000)
 assert.equal(p.minimo,119000);assert.equal(p.maximo,191000)
 const e=calcular(['diagramacao'],35000,{paginas:0,composicaoEspecial:true})
 assert.equal(e.itens[0].subtotalMin,null);assert.equal(e.itens[0].unidade,'projeto');assert.equal(e.pendentes,1)
})
test('taxa externa/administrativa não entra automaticamente; pacote v2 aguarda decisão sem alterar v1',()=>{
 for(const c of ['isbn_ficha','taxa_isbn_cbl','taxa_ficha_cbl'])assert.throws(()=>calcular([c],35000))
 const p=calcular(['parecer','preparacao_nivel_1','diagramacao','capa'],35000)
 assert.equal(p.abate,false);assert.equal(p.abatimentoPendente,true)
})
test('mesma projeção V9 pública e privada em callbacks isolados',()=>{
 const blocks=source.match(/  function catalogoV2\(app\) \{[\s\S]*?  \/\/ Fim do contrato V9\./g)
 assert.equal(blocks.length,2);assert.equal(blocks[0],blocks[1])
})
test('contadores v2 idênticos: símbolos e travessões isolados não são palavras',()=>{
 const jobs=fs.readFileSync('pocketbase/hooks/jobs_processor.js','utf8')
 const x=source.match(/  function contarPalavrasV2\(texto\) \{[\s\S]*?\n  \}/)[0]
 const y=jobs.match(/  function contarPalavras\(texto\) \{[\s\S]*?\n  \}/)[0]
 assert.equal(x.replace('contarPalavrasV2','contarPalavras'),y)
 const count=vm.runInNewContext(x+';contarPalavrasV2')
 const expected=t=>Array.from(t.normalize('NFC').replace(/\u00ad/g,'').matchAll(/\p{N}+(?:[.,]\p{N}+)+|[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-‐‑'’][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu)).length
 for(const t of ['Olá — mãe-d’água # 😀 12 coração','a—b','abc/def','é e\u0301','𠮷 東京','123.45abc','— ♥','soft\u00adhyphen','12.500 e 7,5','palavra '.repeat(35000)])
   assert.equal(count(t),expected(t),t.slice(0,30))
 const leg=jobs.match(/  function contarPalavrasLegado\(texto\) \{[\s\S]*?\n  \}/)[0]
 const old=vm.runInNewContext(leg+';contarPalavrasLegado')
 assert.equal(old('a—b — ♥'),3);assert.equal(count('a—b — ♥'),2)
 assert.match(source,/exigirV2 \? contarPalavrasV2\(texto\) : texto.split/)
 assert.match(jobs,/metodologiaV2\(app\) \? contarPalavras\(texto\) : contarPalavrasLegado\(texto\)/)
})

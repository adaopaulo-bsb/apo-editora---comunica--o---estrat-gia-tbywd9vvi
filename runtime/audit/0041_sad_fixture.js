// Seed only a fresh, isolated database. Never included by production Dockerfile.
migrate((app)=>{
  if($os.getenv('LIVR_AUDIT_ISOLATED')!=='true')throw new Error('Refusing SAD seed outside isolated environment')
  const authorPw=$os.getenv('LIVR_AUDIT_AUTHOR_PASSWORD')||''
  const editorPw=$os.getenv('LIVR_AUDIT_EDITOR_PASSWORD')||''
  if(authorPw.length<25||editorPw.length<25||authorPw===editorPw)throw new Error('Distinct long audit passwords required')
  const users=app.findCollectionByNameOrId('users')
  function user(role,pass){
    const r=new Record(users);r.set('email','avaliacao-'+role+'@example.invalid');r.setPassword(pass);r.set('name',role==='autor'?'Autor fictício — avaliação SAD':'Editor fictício — avaliação SAD');r.set('role',role);r.set('ativo',true);r.set('verified',true);app.save(r);return r
  }
  const author=user('autor',authorPw), editor=user('editor',editorPw)
  const profile=new Record(app.findCollectionByNameOrId('autores'));profile.set('usuario',author.id);profile.set('nome_completo','Autor fictício — avaliação SAD');app.save(profile)
  const work=new Record(app.findCollectionByNameOrId('obras'));work.set('autor',profile.id);work.set('autor_id',author.id);work.set('titulo','A biblioteca de papel — demonstração fictícia');work.set('genero','Conto fictício');work.set('sinopse','Exemplo criado apenas para avaliação de acessibilidade. Nenhum manuscrito real foi usado.');work.set('palavras',132);work.set('estado','raio_x');work.set('status','em_andamento');work.set('objetivo','publicar_vender');work.set('formato','impresso_ebook');app.save(work)
  const rx=new Record(app.findCollectionByNameOrId('raio_x'));rx.set('obra',work.id);rx.set('versao','sad-ficticio');rx.set('origem','simulado');rx.set('resultado',{nota:8,resumo:'Dados inteiramente fictícios: este relatório demonstrativo permite avaliar a leitura e a navegação, sem chamada a inteligência artificial.',pontos_fortes:['A estrutura do conto é clara.','A personagem tem um objetivo compreensível.','A ambientação ajuda a acompanhar a ação.'],ajustes:['Simplificar frases extensas.','Rever transições entre parágrafos.','Uniformizar a pontuação dos diálogos.'],antes_depois:{antes:'A biblioteca estava cheia de livros de papel.',depois:'A biblioteca estava repleta de livros.',motivo:'Exemplo fictício de concisão.'},proximo_passo:'Avaliar a estrutura do relatório e acessar a ficha da obra. Nenhuma contratação será realizada.'});
  // Later migrations may have required status fields.
  if(rx.collection().fields.getByName('nota_prontidao'))rx.set('nota_prontidao',8)
  app.save(rx)
},(app)=>{throw new Error('SAD fixtures are preserved; rollback is deployment-only.')})

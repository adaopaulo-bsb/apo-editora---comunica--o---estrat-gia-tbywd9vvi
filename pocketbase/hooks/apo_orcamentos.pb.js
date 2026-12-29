// Todas as funções vivem dentro da callback para compatibilidade com Skip JSVM.
routerAdd('POST', '/backend/v1/orcamentos/{id}/acao', function (e) {
  const d = e.requestInfo().body || {}
  const id = e.request.pathValue('id')
  const role = e.auth ? e.auth.getString('role') : ''
  const editor = role === 'admin' || role === 'editor'
  if (!e.auth || !e.auth.getBool('verified') || (!editor && role !== 'autor'))
    return e.json(403, { message: 'Entre com uma conta verificada.' })
  const MAX = 1000000000
  const unidades = ['fixo', 'lauda', 'lauda_1800', 'pagina', 'exemplar']
  const pareceres = ['parecer_ate_60k', 'parecer_60k_120k', 'parecer_acima_120k']
  const preparos = ['preparacao_nivel_1', 'preparacao_nivel_2', 'preparacao_nivel_3']
  const extras = [
    'diagramacao',
    'capa',
    'isbn_ficha',
    'impressao',
    'posicionamento_lancamento',
    'ilustracao',
    'ebook_epub',
    'audiolivro',
  ]
  const inteiro = (v, min, max) =>
    typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max
  const autorDaObra = (app, obra) => {
    let a = obra.getString('autor_id')
    if (!a && obra.getString('autor'))
      a = app.findRecordById('autores', obra.getString('autor')).getString('usuario')
    return a
  }
  const listar = (app, col, filtro, ordem, limite, params) =>
    app.findRecordsByFilter(col, filtro, ordem, limite, 0, params)
  const vigente = (app, col, codigo) =>
    listar(
      app,
      col,
      "servico_codigo = {:codigo} && ativo = true && vigente_de <= {:agora} && (vigente_ate = '' || vigente_ate >= {:agora})",
      '-vigente_de',
      1,
      { codigo, agora: new Date().toISOString().replace('T', ' ') },
    )[0]
  // Contrato V9: callbacks Skip isolados; bloco idêntico no GET e POST.
  function catalogoV2(app) {
    const versao = 'v2_palavras'
    const param = app.findRecordsByFilter('parametros_orcamento',
      "chave = 'metodologia_precificacao_v2'", '', 2, 0)
    if (!param.length) return null
    if (param.length !== 1 || param[0].getString('valor') !== versao)
      throw new Error('Versão comercial indisponível.')
    const lista = [
      ['parecer_ate_60k','Parecer até 60 mil palavras','fixo','faixa'],
      ['parecer_60k_120k','Parecer de 60.001 a 120 mil palavras','fixo','faixa'],
      ['parecer_acima_120k','Parecer acima de 120 mil palavras','fixo','a_partir'],
      ['preparacao_nivel_1','Revisão','mil_palavras','faixa'],
      ['preparacao_nivel_2','Preparação','mil_palavras','faixa'],
      ['preparacao_nivel_3','Edição aprofundada','mil_palavras','faixa'],
      ['diagramacao','Diagramação do miolo','pagina','faixa'],
      ['capa','Capa','projeto','faixa'],
      ['ebook_epub','EPUB responsivo','projeto','faixa'],
      ['impressao','Impressão','exemplar','cotacao'],
      ['taxa_isbn_cbl','ISBN (CBL)','fixo','referencia_externa'],
      ['taxa_ficha_cbl','Ficha catalográfica (CBL)','fixo','referencia_externa'],
    ]
    const agora = new Date().toISOString().replace('T',' ')
    return lista.map(([codigo,nome,unidade,tipo])=>{
      const linhas=app.findRecordsByFilter('tabela_precos',
        "servico_codigo = {:codigo} && ativo = true && vigente_de <= {:agora} && (vigente_ate = '' || vigente_ate >= {:agora})",
        '', 2, 0, {codigo,agora})
      if(linhas.length!==1) throw new Error('Vigência comercial ausente/ambígua.')
      const p=linhas[0]
      if(p.getString('versao_metodologia')!==versao || p.getString('unidade')!==unidade ||
        p.getString('tipo_precificacao')!==tipo) throw new Error('Catálogo comercial inconsistente.')
      const min=p.getInt('preco_min_centavos'),max=p.getInt('preco_max_centavos')
      if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max<0||
         min>1000000000||max>1000000000||
         (tipo==='faixa'&&(!min||max<min))||
         (tipo==='referencia_externa'&&(!min||max!==min))||
         (tipo==='a_partir'&&(!min||max!==0))||
         (tipo==='cotacao'&&(min!==0||max!==0)))
        throw new Error('Tarifa comercial inválida.')
      const externo=tipo==='referencia_externa'
      let service
      if(!externo){
        const ss=app.findRecordsByFilter('servicos','codigo = {:codigo} && ativo = true','',2,0,{codigo})
        if(ss.length!==1 || ss[0].getString('unidade')!==unidade) throw new Error('Serviço comercial inconsistente.')
        service=ss[0]
      }
      return {
        codigo,nome,unidade,tipo,min:tipo==='cotacao'?null:min,
        max:tipo==='cotacao'||tipo==='a_partir'?null:max,
        id:service?service.id:'', precoReferenciaId:p.id,
        vigenteDe:p.getString('vigente_de'), cotacao:tipo==='cotacao',
        prazoMin:0,prazoMax:0,
        fonte:externo?p.getString('fonte_referencia'):undefined,
        dataReferencia:externo?p.getString('data_referencia'):undefined,
      }
    })
  }
  // Fim do contrato V9.
  function catalogo(app) {
    const v2 = catalogoV2(app)
    if (v2) {
      const itens = v2.filter(s=>s.tipo!=='referencia_externa')
      for (const codigo of ['ilustracao','posicionamento_lancamento','audiolivro']) {
        const row = listar(app,'servicos','codigo = {:codigo} && ativo = true','',1,{codigo})[0]
        if (row) itens.push({id:row.id,codigo,nome:row.getString('nome'),unidade:'projeto',
          tipo:'cotacao',cotacao:true,min:null,max:null,prazoMin:0,prazoMax:0})
      }
      return itens
    }

    return listar(app, 'servicos', 'ativo = true', 'camada,nome', 100, {})
      .map((s) => {
        const codigo = s.getString('codigo'),
          unidade = s.getString('unidade')
        const p = vigente(app, 'tabela_precos', codigo),
          z = vigente(app, 'tabela_prazos', codigo)
        const min = p ? p.getInt('preco_min_centavos') : 0,
          max = p ? p.getInt('preco_max_centavos') : 0
        const prazoMin = z ? z.getInt('prazo_min_dias_uteis') : 0,
          prazoMax = z ? z.getInt('prazo_max_dias_uteis') : 0
        const cotacao =
          !p ||
          !unidades.includes(unidade) ||
          p.getString('unidade') !== unidade ||
          !inteiro(min, 1, MAX) ||
          !inteiro(max, min, MAX)
        return {
          id: s.id,
          codigo,
          nome: s.getString('nome'),
          unidade,
          cotacao,
          min: cotacao ? null : min,
          max: cotacao ? null : max,
          prazoMin,
          prazoMax,
        }
      })
      .filter((s) => pareceres.concat(preparos, extras).includes(s.codigo))
  }
  function dadosObra(app, obra) {
  function contarPalavrasV2(texto) {
    // Unicode 17.0: equivalentes explícitos de N, L|N, L|M|N.
    // O JSVM Goja não interpreta escapes \p Unicode como os navegadores.
    const N = "\\u{30}-\\u{39}\\u{b2}-\\u{b3}\\u{b9}\\u{bc}-\\u{be}\\u{660}-\\u{669}\\u{6f0}-\\u{6f9}\\u{7c0}-\\u{7c9}\\u{966}-\\u{96f}\\u{9e6}-\\u{9ef}\\u{9f4}-\\u{9f9}\\u{a66}-\\u{a6f}\\u{ae6}-\\u{aef}\\u{b66}-\\u{b6f}\\u{b72}-\\u{b77}\\u{be6}-\\u{bf2}\\u{c66}-\\u{c6f}\\u{c78}-\\u{c7e}\\u{ce6}-\\u{cef}\\u{d58}-\\u{d5e}\\u{d66}-\\u{d78}\\u{de6}-\\u{def}\\u{e50}-\\u{e59}\\u{ed0}-\\u{ed9}\\u{f20}-\\u{f33}\\u{1040}-\\u{1049}\\u{1090}-\\u{1099}\\u{1369}-\\u{137c}\\u{16ee}-\\u{16f0}\\u{17e0}-\\u{17e9}\\u{17f0}-\\u{17f9}\\u{1810}-\\u{1819}\\u{1946}-\\u{194f}\\u{19d0}-\\u{19da}\\u{1a80}-\\u{1a89}\\u{1a90}-\\u{1a99}\\u{1b50}-\\u{1b59}\\u{1bb0}-\\u{1bb9}\\u{1c40}-\\u{1c49}\\u{1c50}-\\u{1c59}\\u{2070}\\u{2074}-\\u{2079}\\u{2080}-\\u{2089}\\u{2150}-\\u{2182}\\u{2185}-\\u{2189}\\u{2460}-\\u{249b}\\u{24ea}-\\u{24ff}\\u{2776}-\\u{2793}\\u{2cfd}\\u{3007}\\u{3021}-\\u{3029}\\u{3038}-\\u{303a}\\u{3192}-\\u{3195}\\u{3220}-\\u{3229}\\u{3248}-\\u{324f}\\u{3251}-\\u{325f}\\u{3280}-\\u{3289}\\u{32b1}-\\u{32bf}\\u{a620}-\\u{a629}\\u{a6e6}-\\u{a6ef}\\u{a830}-\\u{a835}\\u{a8d0}-\\u{a8d9}\\u{a900}-\\u{a909}\\u{a9d0}-\\u{a9d9}\\u{a9f0}-\\u{a9f9}\\u{aa50}-\\u{aa59}\\u{abf0}-\\u{abf9}\\u{ff10}-\\u{ff19}\\u{10107}-\\u{10133}\\u{10140}-\\u{10178}\\u{1018a}-\\u{1018b}\\u{102e1}-\\u{102fb}\\u{10320}-\\u{10323}\\u{10341}\\u{1034a}\\u{103d1}-\\u{103d5}\\u{104a0}-\\u{104a9}\\u{10858}-\\u{1085f}\\u{10879}-\\u{1087f}\\u{108a7}-\\u{108af}\\u{108fb}-\\u{108ff}\\u{10916}-\\u{1091b}\\u{109bc}-\\u{109bd}\\u{109c0}-\\u{109cf}\\u{109d2}-\\u{109ff}\\u{10a40}-\\u{10a48}\\u{10a7d}-\\u{10a7e}\\u{10a9d}-\\u{10a9f}\\u{10aeb}-\\u{10aef}\\u{10b58}-\\u{10b5f}\\u{10b78}-\\u{10b7f}\\u{10ba9}-\\u{10baf}\\u{10cfa}-\\u{10cff}\\u{10d30}-\\u{10d39}\\u{10d40}-\\u{10d49}\\u{10e60}-\\u{10e7e}\\u{10f1d}-\\u{10f26}\\u{10f51}-\\u{10f54}\\u{10fc5}-\\u{10fcb}\\u{11052}-\\u{1106f}\\u{110f0}-\\u{110f9}\\u{11136}-\\u{1113f}\\u{111d0}-\\u{111d9}\\u{111e1}-\\u{111f4}\\u{112f0}-\\u{112f9}\\u{11450}-\\u{11459}\\u{114d0}-\\u{114d9}\\u{11650}-\\u{11659}\\u{116c0}-\\u{116c9}\\u{116d0}-\\u{116e3}\\u{11730}-\\u{1173b}\\u{118e0}-\\u{118f2}\\u{11950}-\\u{11959}\\u{11bf0}-\\u{11bf9}\\u{11c50}-\\u{11c6c}\\u{11d50}-\\u{11d59}\\u{11da0}-\\u{11da9}\\u{11de0}-\\u{11de9}\\u{11f50}-\\u{11f59}\\u{11fc0}-\\u{11fd4}\\u{12400}-\\u{1246e}\\u{16130}-\\u{16139}\\u{16a60}-\\u{16a69}\\u{16ac0}-\\u{16ac9}\\u{16b50}-\\u{16b59}\\u{16b5b}-\\u{16b61}\\u{16d70}-\\u{16d79}\\u{16e80}-\\u{16e96}\\u{16ff4}-\\u{16ff6}\\u{1ccf0}-\\u{1ccf9}\\u{1d2c0}-\\u{1d2d3}\\u{1d2e0}-\\u{1d2f3}\\u{1d360}-\\u{1d378}\\u{1d7ce}-\\u{1d7ff}\\u{1e140}-\\u{1e149}\\u{1e2f0}-\\u{1e2f9}\\u{1e4f0}-\\u{1e4f9}\\u{1e5f1}-\\u{1e5fa}\\u{1e8c7}-\\u{1e8cf}\\u{1e950}-\\u{1e959}\\u{1ec71}-\\u{1ecab}\\u{1ecad}-\\u{1ecaf}\\u{1ecb1}-\\u{1ecb4}\\u{1ed01}-\\u{1ed2d}\\u{1ed2f}-\\u{1ed3d}\\u{1f100}-\\u{1f10c}\\u{1fbf0}-\\u{1fbf9}"
    const LN = "\\u{30}-\\u{39}\\u{41}-\\u{5a}\\u{61}-\\u{7a}\\u{aa}\\u{b2}-\\u{b3}\\u{b5}\\u{b9}-\\u{ba}\\u{bc}-\\u{be}\\u{c0}-\\u{d6}\\u{d8}-\\u{f6}\\u{f8}-\\u{2c1}\\u{2c6}-\\u{2d1}\\u{2e0}-\\u{2e4}\\u{2ec}\\u{2ee}\\u{370}-\\u{374}\\u{376}-\\u{377}\\u{37a}-\\u{37d}\\u{37f}\\u{386}\\u{388}-\\u{38a}\\u{38c}\\u{38e}-\\u{3a1}\\u{3a3}-\\u{3f5}\\u{3f7}-\\u{481}\\u{48a}-\\u{52f}\\u{531}-\\u{556}\\u{559}\\u{560}-\\u{588}\\u{5d0}-\\u{5ea}\\u{5ef}-\\u{5f2}\\u{620}-\\u{64a}\\u{660}-\\u{669}\\u{66e}-\\u{66f}\\u{671}-\\u{6d3}\\u{6d5}\\u{6e5}-\\u{6e6}\\u{6ee}-\\u{6fc}\\u{6ff}\\u{710}\\u{712}-\\u{72f}\\u{74d}-\\u{7a5}\\u{7b1}\\u{7c0}-\\u{7ea}\\u{7f4}-\\u{7f5}\\u{7fa}\\u{800}-\\u{815}\\u{81a}\\u{824}\\u{828}\\u{840}-\\u{858}\\u{860}-\\u{86a}\\u{870}-\\u{887}\\u{889}-\\u{88f}\\u{8a0}-\\u{8c9}\\u{904}-\\u{939}\\u{93d}\\u{950}\\u{958}-\\u{961}\\u{966}-\\u{96f}\\u{971}-\\u{980}\\u{985}-\\u{98c}\\u{98f}-\\u{990}\\u{993}-\\u{9a8}\\u{9aa}-\\u{9b0}\\u{9b2}\\u{9b6}-\\u{9b9}\\u{9bd}\\u{9ce}\\u{9dc}-\\u{9dd}\\u{9df}-\\u{9e1}\\u{9e6}-\\u{9f1}\\u{9f4}-\\u{9f9}\\u{9fc}\\u{a05}-\\u{a0a}\\u{a0f}-\\u{a10}\\u{a13}-\\u{a28}\\u{a2a}-\\u{a30}\\u{a32}-\\u{a33}\\u{a35}-\\u{a36}\\u{a38}-\\u{a39}\\u{a59}-\\u{a5c}\\u{a5e}\\u{a66}-\\u{a6f}\\u{a72}-\\u{a74}\\u{a85}-\\u{a8d}\\u{a8f}-\\u{a91}\\u{a93}-\\u{aa8}\\u{aaa}-\\u{ab0}\\u{ab2}-\\u{ab3}\\u{ab5}-\\u{ab9}\\u{abd}\\u{ad0}\\u{ae0}-\\u{ae1}\\u{ae6}-\\u{aef}\\u{af9}\\u{b05}-\\u{b0c}\\u{b0f}-\\u{b10}\\u{b13}-\\u{b28}\\u{b2a}-\\u{b30}\\u{b32}-\\u{b33}\\u{b35}-\\u{b39}\\u{b3d}\\u{b5c}-\\u{b5d}\\u{b5f}-\\u{b61}\\u{b66}-\\u{b6f}\\u{b71}-\\u{b77}\\u{b83}\\u{b85}-\\u{b8a}\\u{b8e}-\\u{b90}\\u{b92}-\\u{b95}\\u{b99}-\\u{b9a}\\u{b9c}\\u{b9e}-\\u{b9f}\\u{ba3}-\\u{ba4}\\u{ba8}-\\u{baa}\\u{bae}-\\u{bb9}\\u{bd0}\\u{be6}-\\u{bf2}\\u{c05}-\\u{c0c}\\u{c0e}-\\u{c10}\\u{c12}-\\u{c28}\\u{c2a}-\\u{c39}\\u{c3d}\\u{c58}-\\u{c5a}\\u{c5c}-\\u{c5d}\\u{c60}-\\u{c61}\\u{c66}-\\u{c6f}\\u{c78}-\\u{c7e}\\u{c80}\\u{c85}-\\u{c8c}\\u{c8e}-\\u{c90}\\u{c92}-\\u{ca8}\\u{caa}-\\u{cb3}\\u{cb5}-\\u{cb9}\\u{cbd}\\u{cdc}-\\u{cde}\\u{ce0}-\\u{ce1}\\u{ce6}-\\u{cef}\\u{cf1}-\\u{cf2}\\u{d04}-\\u{d0c}\\u{d0e}-\\u{d10}\\u{d12}-\\u{d3a}\\u{d3d}\\u{d4e}\\u{d54}-\\u{d56}\\u{d58}-\\u{d61}\\u{d66}-\\u{d78}\\u{d7a}-\\u{d7f}\\u{d85}-\\u{d96}\\u{d9a}-\\u{db1}\\u{db3}-\\u{dbb}\\u{dbd}\\u{dc0}-\\u{dc6}\\u{de6}-\\u{def}\\u{e01}-\\u{e30}\\u{e32}-\\u{e33}\\u{e40}-\\u{e46}\\u{e50}-\\u{e59}\\u{e81}-\\u{e82}\\u{e84}\\u{e86}-\\u{e8a}\\u{e8c}-\\u{ea3}\\u{ea5}\\u{ea7}-\\u{eb0}\\u{eb2}-\\u{eb3}\\u{ebd}\\u{ec0}-\\u{ec4}\\u{ec6}\\u{ed0}-\\u{ed9}\\u{edc}-\\u{edf}\\u{f00}\\u{f20}-\\u{f33}\\u{f40}-\\u{f47}\\u{f49}-\\u{f6c}\\u{f88}-\\u{f8c}\\u{1000}-\\u{102a}\\u{103f}-\\u{1049}\\u{1050}-\\u{1055}\\u{105a}-\\u{105d}\\u{1061}\\u{1065}-\\u{1066}\\u{106e}-\\u{1070}\\u{1075}-\\u{1081}\\u{108e}\\u{1090}-\\u{1099}\\u{10a0}-\\u{10c5}\\u{10c7}\\u{10cd}\\u{10d0}-\\u{10fa}\\u{10fc}-\\u{1248}\\u{124a}-\\u{124d}\\u{1250}-\\u{1256}\\u{1258}\\u{125a}-\\u{125d}\\u{1260}-\\u{1288}\\u{128a}-\\u{128d}\\u{1290}-\\u{12b0}\\u{12b2}-\\u{12b5}\\u{12b8}-\\u{12be}\\u{12c0}\\u{12c2}-\\u{12c5}\\u{12c8}-\\u{12d6}\\u{12d8}-\\u{1310}\\u{1312}-\\u{1315}\\u{1318}-\\u{135a}\\u{1369}-\\u{137c}\\u{1380}-\\u{138f}\\u{13a0}-\\u{13f5}\\u{13f8}-\\u{13fd}\\u{1401}-\\u{166c}\\u{166f}-\\u{167f}\\u{1681}-\\u{169a}\\u{16a0}-\\u{16ea}\\u{16ee}-\\u{16f8}\\u{1700}-\\u{1711}\\u{171f}-\\u{1731}\\u{1740}-\\u{1751}\\u{1760}-\\u{176c}\\u{176e}-\\u{1770}\\u{1780}-\\u{17b3}\\u{17d7}\\u{17dc}\\u{17e0}-\\u{17e9}\\u{17f0}-\\u{17f9}\\u{1810}-\\u{1819}\\u{1820}-\\u{1878}\\u{1880}-\\u{1884}\\u{1887}-\\u{18a8}\\u{18aa}\\u{18b0}-\\u{18f5}\\u{1900}-\\u{191e}\\u{1946}-\\u{196d}\\u{1970}-\\u{1974}\\u{1980}-\\u{19ab}\\u{19b0}-\\u{19c9}\\u{19d0}-\\u{19da}\\u{1a00}-\\u{1a16}\\u{1a20}-\\u{1a54}\\u{1a80}-\\u{1a89}\\u{1a90}-\\u{1a99}\\u{1aa7}\\u{1b05}-\\u{1b33}\\u{1b45}-\\u{1b4c}\\u{1b50}-\\u{1b59}\\u{1b83}-\\u{1ba0}\\u{1bae}-\\u{1be5}\\u{1c00}-\\u{1c23}\\u{1c40}-\\u{1c49}\\u{1c4d}-\\u{1c7d}\\u{1c80}-\\u{1c8a}\\u{1c90}-\\u{1cba}\\u{1cbd}-\\u{1cbf}\\u{1ce9}-\\u{1cec}\\u{1cee}-\\u{1cf3}\\u{1cf5}-\\u{1cf6}\\u{1cfa}\\u{1d00}-\\u{1dbf}\\u{1e00}-\\u{1f15}\\u{1f18}-\\u{1f1d}\\u{1f20}-\\u{1f45}\\u{1f48}-\\u{1f4d}\\u{1f50}-\\u{1f57}\\u{1f59}\\u{1f5b}\\u{1f5d}\\u{1f5f}-\\u{1f7d}\\u{1f80}-\\u{1fb4}\\u{1fb6}-\\u{1fbc}\\u{1fbe}\\u{1fc2}-\\u{1fc4}\\u{1fc6}-\\u{1fcc}\\u{1fd0}-\\u{1fd3}\\u{1fd6}-\\u{1fdb}\\u{1fe0}-\\u{1fec}\\u{1ff2}-\\u{1ff4}\\u{1ff6}-\\u{1ffc}\\u{2070}-\\u{2071}\\u{2074}-\\u{2079}\\u{207f}-\\u{2089}\\u{2090}-\\u{209c}\\u{2102}\\u{2107}\\u{210a}-\\u{2113}\\u{2115}\\u{2119}-\\u{211d}\\u{2124}\\u{2126}\\u{2128}\\u{212a}-\\u{212d}\\u{212f}-\\u{2139}\\u{213c}-\\u{213f}\\u{2145}-\\u{2149}\\u{214e}\\u{2150}-\\u{2189}\\u{2460}-\\u{249b}\\u{24ea}-\\u{24ff}\\u{2776}-\\u{2793}\\u{2c00}-\\u{2ce4}\\u{2ceb}-\\u{2cee}\\u{2cf2}-\\u{2cf3}\\u{2cfd}\\u{2d00}-\\u{2d25}\\u{2d27}\\u{2d2d}\\u{2d30}-\\u{2d67}\\u{2d6f}\\u{2d80}-\\u{2d96}\\u{2da0}-\\u{2da6}\\u{2da8}-\\u{2dae}\\u{2db0}-\\u{2db6}\\u{2db8}-\\u{2dbe}\\u{2dc0}-\\u{2dc6}\\u{2dc8}-\\u{2dce}\\u{2dd0}-\\u{2dd6}\\u{2dd8}-\\u{2dde}\\u{2e2f}\\u{3005}-\\u{3007}\\u{3021}-\\u{3029}\\u{3031}-\\u{3035}\\u{3038}-\\u{303c}\\u{3041}-\\u{3096}\\u{309d}-\\u{309f}\\u{30a1}-\\u{30fa}\\u{30fc}-\\u{30ff}\\u{3105}-\\u{312f}\\u{3131}-\\u{318e}\\u{3192}-\\u{3195}\\u{31a0}-\\u{31bf}\\u{31f0}-\\u{31ff}\\u{3220}-\\u{3229}\\u{3248}-\\u{324f}\\u{3251}-\\u{325f}\\u{3280}-\\u{3289}\\u{32b1}-\\u{32bf}\\u{3400}-\\u{4dbf}\\u{4e00}-\\u{a48c}\\u{a4d0}-\\u{a4fd}\\u{a500}-\\u{a60c}\\u{a610}-\\u{a62b}\\u{a640}-\\u{a66e}\\u{a67f}-\\u{a69d}\\u{a6a0}-\\u{a6ef}\\u{a717}-\\u{a71f}\\u{a722}-\\u{a788}\\u{a78b}-\\u{a7dc}\\u{a7f1}-\\u{a801}\\u{a803}-\\u{a805}\\u{a807}-\\u{a80a}\\u{a80c}-\\u{a822}\\u{a830}-\\u{a835}\\u{a840}-\\u{a873}\\u{a882}-\\u{a8b3}\\u{a8d0}-\\u{a8d9}\\u{a8f2}-\\u{a8f7}\\u{a8fb}\\u{a8fd}-\\u{a8fe}\\u{a900}-\\u{a925}\\u{a930}-\\u{a946}\\u{a960}-\\u{a97c}\\u{a984}-\\u{a9b2}\\u{a9cf}-\\u{a9d9}\\u{a9e0}-\\u{a9e4}\\u{a9e6}-\\u{a9fe}\\u{aa00}-\\u{aa28}\\u{aa40}-\\u{aa42}\\u{aa44}-\\u{aa4b}\\u{aa50}-\\u{aa59}\\u{aa60}-\\u{aa76}\\u{aa7a}\\u{aa7e}-\\u{aaaf}\\u{aab1}\\u{aab5}-\\u{aab6}\\u{aab9}-\\u{aabd}\\u{aac0}\\u{aac2}\\u{aadb}-\\u{aadd}\\u{aae0}-\\u{aaea}\\u{aaf2}-\\u{aaf4}\\u{ab01}-\\u{ab06}\\u{ab09}-\\u{ab0e}\\u{ab11}-\\u{ab16}\\u{ab20}-\\u{ab26}\\u{ab28}-\\u{ab2e}\\u{ab30}-\\u{ab5a}\\u{ab5c}-\\u{ab69}\\u{ab70}-\\u{abe2}\\u{abf0}-\\u{abf9}\\u{ac00}-\\u{d7a3}\\u{d7b0}-\\u{d7c6}\\u{d7cb}-\\u{d7fb}\\u{f900}-\\u{fa6d}\\u{fa70}-\\u{fad9}\\u{fb00}-\\u{fb06}\\u{fb13}-\\u{fb17}\\u{fb1d}\\u{fb1f}-\\u{fb28}\\u{fb2a}-\\u{fb36}\\u{fb38}-\\u{fb3c}\\u{fb3e}\\u{fb40}-\\u{fb41}\\u{fb43}-\\u{fb44}\\u{fb46}-\\u{fbb1}\\u{fbd3}-\\u{fd3d}\\u{fd50}-\\u{fd8f}\\u{fd92}-\\u{fdc7}\\u{fdf0}-\\u{fdfb}\\u{fe70}-\\u{fe74}\\u{fe76}-\\u{fefc}\\u{ff10}-\\u{ff19}\\u{ff21}-\\u{ff3a}\\u{ff41}-\\u{ff5a}\\u{ff66}-\\u{ffbe}\\u{ffc2}-\\u{ffc7}\\u{ffca}-\\u{ffcf}\\u{ffd2}-\\u{ffd7}\\u{ffda}-\\u{ffdc}\\u{10000}-\\u{1000b}\\u{1000d}-\\u{10026}\\u{10028}-\\u{1003a}\\u{1003c}-\\u{1003d}\\u{1003f}-\\u{1004d}\\u{10050}-\\u{1005d}\\u{10080}-\\u{100fa}\\u{10107}-\\u{10133}\\u{10140}-\\u{10178}\\u{1018a}-\\u{1018b}\\u{10280}-\\u{1029c}\\u{102a0}-\\u{102d0}\\u{102e1}-\\u{102fb}\\u{10300}-\\u{10323}\\u{1032d}-\\u{1034a}\\u{10350}-\\u{10375}\\u{10380}-\\u{1039d}\\u{103a0}-\\u{103c3}\\u{103c8}-\\u{103cf}\\u{103d1}-\\u{103d5}\\u{10400}-\\u{1049d}\\u{104a0}-\\u{104a9}\\u{104b0}-\\u{104d3}\\u{104d8}-\\u{104fb}\\u{10500}-\\u{10527}\\u{10530}-\\u{10563}\\u{10570}-\\u{1057a}\\u{1057c}-\\u{1058a}\\u{1058c}-\\u{10592}\\u{10594}-\\u{10595}\\u{10597}-\\u{105a1}\\u{105a3}-\\u{105b1}\\u{105b3}-\\u{105b9}\\u{105bb}-\\u{105bc}\\u{105c0}-\\u{105f3}\\u{10600}-\\u{10736}\\u{10740}-\\u{10755}\\u{10760}-\\u{10767}\\u{10780}-\\u{10785}\\u{10787}-\\u{107b0}\\u{107b2}-\\u{107ba}\\u{10800}-\\u{10805}\\u{10808}\\u{1080a}-\\u{10835}\\u{10837}-\\u{10838}\\u{1083c}\\u{1083f}-\\u{10855}\\u{10858}-\\u{10876}\\u{10879}-\\u{1089e}\\u{108a7}-\\u{108af}\\u{108e0}-\\u{108f2}\\u{108f4}-\\u{108f5}\\u{108fb}-\\u{1091b}\\u{10920}-\\u{10939}\\u{10940}-\\u{10959}\\u{10980}-\\u{109b7}\\u{109bc}-\\u{109cf}\\u{109d2}-\\u{10a00}\\u{10a10}-\\u{10a13}\\u{10a15}-\\u{10a17}\\u{10a19}-\\u{10a35}\\u{10a40}-\\u{10a48}\\u{10a60}-\\u{10a7e}\\u{10a80}-\\u{10a9f}\\u{10ac0}-\\u{10ac7}\\u{10ac9}-\\u{10ae4}\\u{10aeb}-\\u{10aef}\\u{10b00}-\\u{10b35}\\u{10b40}-\\u{10b55}\\u{10b58}-\\u{10b72}\\u{10b78}-\\u{10b91}\\u{10ba9}-\\u{10baf}\\u{10c00}-\\u{10c48}\\u{10c80}-\\u{10cb2}\\u{10cc0}-\\u{10cf2}\\u{10cfa}-\\u{10d23}\\u{10d30}-\\u{10d39}\\u{10d40}-\\u{10d65}\\u{10d6f}-\\u{10d85}\\u{10e60}-\\u{10e7e}\\u{10e80}-\\u{10ea9}\\u{10eb0}-\\u{10eb1}\\u{10ec2}-\\u{10ec7}\\u{10f00}-\\u{10f27}\\u{10f30}-\\u{10f45}\\u{10f51}-\\u{10f54}\\u{10f70}-\\u{10f81}\\u{10fb0}-\\u{10fcb}\\u{10fe0}-\\u{10ff6}\\u{11003}-\\u{11037}\\u{11052}-\\u{1106f}\\u{11071}-\\u{11072}\\u{11075}\\u{11083}-\\u{110af}\\u{110d0}-\\u{110e8}\\u{110f0}-\\u{110f9}\\u{11103}-\\u{11126}\\u{11136}-\\u{1113f}\\u{11144}\\u{11147}\\u{11150}-\\u{11172}\\u{11176}\\u{11183}-\\u{111b2}\\u{111c1}-\\u{111c4}\\u{111d0}-\\u{111da}\\u{111dc}\\u{111e1}-\\u{111f4}\\u{11200}-\\u{11211}\\u{11213}-\\u{1122b}\\u{1123f}-\\u{11240}\\u{11280}-\\u{11286}\\u{11288}\\u{1128a}-\\u{1128d}\\u{1128f}-\\u{1129d}\\u{1129f}-\\u{112a8}\\u{112b0}-\\u{112de}\\u{112f0}-\\u{112f9}\\u{11305}-\\u{1130c}\\u{1130f}-\\u{11310}\\u{11313}-\\u{11328}\\u{1132a}-\\u{11330}\\u{11332}-\\u{11333}\\u{11335}-\\u{11339}\\u{1133d}\\u{11350}\\u{1135d}-\\u{11361}\\u{11380}-\\u{11389}\\u{1138b}\\u{1138e}\\u{11390}-\\u{113b5}\\u{113b7}\\u{113d1}\\u{113d3}\\u{11400}-\\u{11434}\\u{11447}-\\u{1144a}\\u{11450}-\\u{11459}\\u{1145f}-\\u{11461}\\u{11480}-\\u{114af}\\u{114c4}-\\u{114c5}\\u{114c7}\\u{114d0}-\\u{114d9}\\u{11580}-\\u{115ae}\\u{115d8}-\\u{115db}\\u{11600}-\\u{1162f}\\u{11644}\\u{11650}-\\u{11659}\\u{11680}-\\u{116aa}\\u{116b8}\\u{116c0}-\\u{116c9}\\u{116d0}-\\u{116e3}\\u{11700}-\\u{1171a}\\u{11730}-\\u{1173b}\\u{11740}-\\u{11746}\\u{11800}-\\u{1182b}\\u{118a0}-\\u{118f2}\\u{118ff}-\\u{11906}\\u{11909}\\u{1190c}-\\u{11913}\\u{11915}-\\u{11916}\\u{11918}-\\u{1192f}\\u{1193f}\\u{11941}\\u{11950}-\\u{11959}\\u{119a0}-\\u{119a7}\\u{119aa}-\\u{119d0}\\u{119e1}\\u{119e3}\\u{11a00}\\u{11a0b}-\\u{11a32}\\u{11a3a}\\u{11a50}\\u{11a5c}-\\u{11a89}\\u{11a9d}\\u{11ab0}-\\u{11af8}\\u{11bc0}-\\u{11be0}\\u{11bf0}-\\u{11bf9}\\u{11c00}-\\u{11c08}\\u{11c0a}-\\u{11c2e}\\u{11c40}\\u{11c50}-\\u{11c6c}\\u{11c72}-\\u{11c8f}\\u{11d00}-\\u{11d06}\\u{11d08}-\\u{11d09}\\u{11d0b}-\\u{11d30}\\u{11d46}\\u{11d50}-\\u{11d59}\\u{11d60}-\\u{11d65}\\u{11d67}-\\u{11d68}\\u{11d6a}-\\u{11d89}\\u{11d98}\\u{11da0}-\\u{11da9}\\u{11db0}-\\u{11ddb}\\u{11de0}-\\u{11de9}\\u{11ee0}-\\u{11ef2}\\u{11f02}\\u{11f04}-\\u{11f10}\\u{11f12}-\\u{11f33}\\u{11f50}-\\u{11f59}\\u{11fb0}\\u{11fc0}-\\u{11fd4}\\u{12000}-\\u{12399}\\u{12400}-\\u{1246e}\\u{12480}-\\u{12543}\\u{12f90}-\\u{12ff0}\\u{13000}-\\u{1342f}\\u{13441}-\\u{13446}\\u{13460}-\\u{143fa}\\u{14400}-\\u{14646}\\u{16100}-\\u{1611d}\\u{16130}-\\u{16139}\\u{16800}-\\u{16a38}\\u{16a40}-\\u{16a5e}\\u{16a60}-\\u{16a69}\\u{16a70}-\\u{16abe}\\u{16ac0}-\\u{16ac9}\\u{16ad0}-\\u{16aed}\\u{16b00}-\\u{16b2f}\\u{16b40}-\\u{16b43}\\u{16b50}-\\u{16b59}\\u{16b5b}-\\u{16b61}\\u{16b63}-\\u{16b77}\\u{16b7d}-\\u{16b8f}\\u{16d40}-\\u{16d6c}\\u{16d70}-\\u{16d79}\\u{16e40}-\\u{16e96}\\u{16ea0}-\\u{16eb8}\\u{16ebb}-\\u{16ed3}\\u{16f00}-\\u{16f4a}\\u{16f50}\\u{16f93}-\\u{16f9f}\\u{16fe0}-\\u{16fe1}\\u{16fe3}\\u{16ff2}-\\u{16ff6}\\u{17000}-\\u{18cd5}\\u{18cff}-\\u{18d1e}\\u{18d80}-\\u{18df2}\\u{1aff0}-\\u{1aff3}\\u{1aff5}-\\u{1affb}\\u{1affd}-\\u{1affe}\\u{1b000}-\\u{1b122}\\u{1b132}\\u{1b150}-\\u{1b152}\\u{1b155}\\u{1b164}-\\u{1b167}\\u{1b170}-\\u{1b2fb}\\u{1bc00}-\\u{1bc6a}\\u{1bc70}-\\u{1bc7c}\\u{1bc80}-\\u{1bc88}\\u{1bc90}-\\u{1bc99}\\u{1ccf0}-\\u{1ccf9}\\u{1d2c0}-\\u{1d2d3}\\u{1d2e0}-\\u{1d2f3}\\u{1d360}-\\u{1d378}\\u{1d400}-\\u{1d454}\\u{1d456}-\\u{1d49c}\\u{1d49e}-\\u{1d49f}\\u{1d4a2}\\u{1d4a5}-\\u{1d4a6}\\u{1d4a9}-\\u{1d4ac}\\u{1d4ae}-\\u{1d4b9}\\u{1d4bb}\\u{1d4bd}-\\u{1d4c3}\\u{1d4c5}-\\u{1d505}\\u{1d507}-\\u{1d50a}\\u{1d50d}-\\u{1d514}\\u{1d516}-\\u{1d51c}\\u{1d51e}-\\u{1d539}\\u{1d53b}-\\u{1d53e}\\u{1d540}-\\u{1d544}\\u{1d546}\\u{1d54a}-\\u{1d550}\\u{1d552}-\\u{1d6a5}\\u{1d6a8}-\\u{1d6c0}\\u{1d6c2}-\\u{1d6da}\\u{1d6dc}-\\u{1d6fa}\\u{1d6fc}-\\u{1d714}\\u{1d716}-\\u{1d734}\\u{1d736}-\\u{1d74e}\\u{1d750}-\\u{1d76e}\\u{1d770}-\\u{1d788}\\u{1d78a}-\\u{1d7a8}\\u{1d7aa}-\\u{1d7c2}\\u{1d7c4}-\\u{1d7cb}\\u{1d7ce}-\\u{1d7ff}\\u{1df00}-\\u{1df1e}\\u{1df25}-\\u{1df2a}\\u{1e030}-\\u{1e06d}\\u{1e100}-\\u{1e12c}\\u{1e137}-\\u{1e13d}\\u{1e140}-\\u{1e149}\\u{1e14e}\\u{1e290}-\\u{1e2ad}\\u{1e2c0}-\\u{1e2eb}\\u{1e2f0}-\\u{1e2f9}\\u{1e4d0}-\\u{1e4eb}\\u{1e4f0}-\\u{1e4f9}\\u{1e5d0}-\\u{1e5ed}\\u{1e5f0}-\\u{1e5fa}\\u{1e6c0}-\\u{1e6de}\\u{1e6e0}-\\u{1e6e2}\\u{1e6e4}-\\u{1e6e5}\\u{1e6e7}-\\u{1e6ed}\\u{1e6f0}-\\u{1e6f4}\\u{1e6fe}-\\u{1e6ff}\\u{1e7e0}-\\u{1e7e6}\\u{1e7e8}-\\u{1e7eb}\\u{1e7ed}-\\u{1e7ee}\\u{1e7f0}-\\u{1e7fe}\\u{1e800}-\\u{1e8c4}\\u{1e8c7}-\\u{1e8cf}\\u{1e900}-\\u{1e943}\\u{1e94b}\\u{1e950}-\\u{1e959}\\u{1ec71}-\\u{1ecab}\\u{1ecad}-\\u{1ecaf}\\u{1ecb1}-\\u{1ecb4}\\u{1ed01}-\\u{1ed2d}\\u{1ed2f}-\\u{1ed3d}\\u{1ee00}-\\u{1ee03}\\u{1ee05}-\\u{1ee1f}\\u{1ee21}-\\u{1ee22}\\u{1ee24}\\u{1ee27}\\u{1ee29}-\\u{1ee32}\\u{1ee34}-\\u{1ee37}\\u{1ee39}\\u{1ee3b}\\u{1ee42}\\u{1ee47}\\u{1ee49}\\u{1ee4b}\\u{1ee4d}-\\u{1ee4f}\\u{1ee51}-\\u{1ee52}\\u{1ee54}\\u{1ee57}\\u{1ee59}\\u{1ee5b}\\u{1ee5d}\\u{1ee5f}\\u{1ee61}-\\u{1ee62}\\u{1ee64}\\u{1ee67}-\\u{1ee6a}\\u{1ee6c}-\\u{1ee72}\\u{1ee74}-\\u{1ee77}\\u{1ee79}-\\u{1ee7c}\\u{1ee7e}\\u{1ee80}-\\u{1ee89}\\u{1ee8b}-\\u{1ee9b}\\u{1eea1}-\\u{1eea3}\\u{1eea5}-\\u{1eea9}\\u{1eeab}-\\u{1eebb}\\u{1f100}-\\u{1f10c}\\u{1fbf0}-\\u{1fbf9}\\u{20000}-\\u{2a6df}\\u{2a700}-\\u{2b81d}\\u{2b820}-\\u{2cead}\\u{2ceb0}-\\u{2ebe0}\\u{2ebf0}-\\u{2ee5d}\\u{2f800}-\\u{2fa1d}\\u{30000}-\\u{3134a}\\u{31350}-\\u{33479}"
    const LMN = "\\u{30}-\\u{39}\\u{41}-\\u{5a}\\u{61}-\\u{7a}\\u{aa}\\u{b2}-\\u{b3}\\u{b5}\\u{b9}-\\u{ba}\\u{bc}-\\u{be}\\u{c0}-\\u{d6}\\u{d8}-\\u{f6}\\u{f8}-\\u{2c1}\\u{2c6}-\\u{2d1}\\u{2e0}-\\u{2e4}\\u{2ec}\\u{2ee}\\u{300}-\\u{374}\\u{376}-\\u{377}\\u{37a}-\\u{37d}\\u{37f}\\u{386}\\u{388}-\\u{38a}\\u{38c}\\u{38e}-\\u{3a1}\\u{3a3}-\\u{3f5}\\u{3f7}-\\u{481}\\u{483}-\\u{52f}\\u{531}-\\u{556}\\u{559}\\u{560}-\\u{588}\\u{591}-\\u{5bd}\\u{5bf}\\u{5c1}-\\u{5c2}\\u{5c4}-\\u{5c5}\\u{5c7}\\u{5d0}-\\u{5ea}\\u{5ef}-\\u{5f2}\\u{610}-\\u{61a}\\u{620}-\\u{669}\\u{66e}-\\u{6d3}\\u{6d5}-\\u{6dc}\\u{6df}-\\u{6e8}\\u{6ea}-\\u{6fc}\\u{6ff}\\u{710}-\\u{74a}\\u{74d}-\\u{7b1}\\u{7c0}-\\u{7f5}\\u{7fa}\\u{7fd}\\u{800}-\\u{82d}\\u{840}-\\u{85b}\\u{860}-\\u{86a}\\u{870}-\\u{887}\\u{889}-\\u{88f}\\u{897}-\\u{8e1}\\u{8e3}-\\u{963}\\u{966}-\\u{96f}\\u{971}-\\u{983}\\u{985}-\\u{98c}\\u{98f}-\\u{990}\\u{993}-\\u{9a8}\\u{9aa}-\\u{9b0}\\u{9b2}\\u{9b6}-\\u{9b9}\\u{9bc}-\\u{9c4}\\u{9c7}-\\u{9c8}\\u{9cb}-\\u{9ce}\\u{9d7}\\u{9dc}-\\u{9dd}\\u{9df}-\\u{9e3}\\u{9e6}-\\u{9f1}\\u{9f4}-\\u{9f9}\\u{9fc}\\u{9fe}\\u{a01}-\\u{a03}\\u{a05}-\\u{a0a}\\u{a0f}-\\u{a10}\\u{a13}-\\u{a28}\\u{a2a}-\\u{a30}\\u{a32}-\\u{a33}\\u{a35}-\\u{a36}\\u{a38}-\\u{a39}\\u{a3c}\\u{a3e}-\\u{a42}\\u{a47}-\\u{a48}\\u{a4b}-\\u{a4d}\\u{a51}\\u{a59}-\\u{a5c}\\u{a5e}\\u{a66}-\\u{a75}\\u{a81}-\\u{a83}\\u{a85}-\\u{a8d}\\u{a8f}-\\u{a91}\\u{a93}-\\u{aa8}\\u{aaa}-\\u{ab0}\\u{ab2}-\\u{ab3}\\u{ab5}-\\u{ab9}\\u{abc}-\\u{ac5}\\u{ac7}-\\u{ac9}\\u{acb}-\\u{acd}\\u{ad0}\\u{ae0}-\\u{ae3}\\u{ae6}-\\u{aef}\\u{af9}-\\u{aff}\\u{b01}-\\u{b03}\\u{b05}-\\u{b0c}\\u{b0f}-\\u{b10}\\u{b13}-\\u{b28}\\u{b2a}-\\u{b30}\\u{b32}-\\u{b33}\\u{b35}-\\u{b39}\\u{b3c}-\\u{b44}\\u{b47}-\\u{b48}\\u{b4b}-\\u{b4d}\\u{b55}-\\u{b57}\\u{b5c}-\\u{b5d}\\u{b5f}-\\u{b63}\\u{b66}-\\u{b6f}\\u{b71}-\\u{b77}\\u{b82}-\\u{b83}\\u{b85}-\\u{b8a}\\u{b8e}-\\u{b90}\\u{b92}-\\u{b95}\\u{b99}-\\u{b9a}\\u{b9c}\\u{b9e}-\\u{b9f}\\u{ba3}-\\u{ba4}\\u{ba8}-\\u{baa}\\u{bae}-\\u{bb9}\\u{bbe}-\\u{bc2}\\u{bc6}-\\u{bc8}\\u{bca}-\\u{bcd}\\u{bd0}\\u{bd7}\\u{be6}-\\u{bf2}\\u{c00}-\\u{c0c}\\u{c0e}-\\u{c10}\\u{c12}-\\u{c28}\\u{c2a}-\\u{c39}\\u{c3c}-\\u{c44}\\u{c46}-\\u{c48}\\u{c4a}-\\u{c4d}\\u{c55}-\\u{c56}\\u{c58}-\\u{c5a}\\u{c5c}-\\u{c5d}\\u{c60}-\\u{c63}\\u{c66}-\\u{c6f}\\u{c78}-\\u{c7e}\\u{c80}-\\u{c83}\\u{c85}-\\u{c8c}\\u{c8e}-\\u{c90}\\u{c92}-\\u{ca8}\\u{caa}-\\u{cb3}\\u{cb5}-\\u{cb9}\\u{cbc}-\\u{cc4}\\u{cc6}-\\u{cc8}\\u{cca}-\\u{ccd}\\u{cd5}-\\u{cd6}\\u{cdc}-\\u{cde}\\u{ce0}-\\u{ce3}\\u{ce6}-\\u{cef}\\u{cf1}-\\u{cf3}\\u{d00}-\\u{d0c}\\u{d0e}-\\u{d10}\\u{d12}-\\u{d44}\\u{d46}-\\u{d48}\\u{d4a}-\\u{d4e}\\u{d54}-\\u{d63}\\u{d66}-\\u{d78}\\u{d7a}-\\u{d7f}\\u{d81}-\\u{d83}\\u{d85}-\\u{d96}\\u{d9a}-\\u{db1}\\u{db3}-\\u{dbb}\\u{dbd}\\u{dc0}-\\u{dc6}\\u{dca}\\u{dcf}-\\u{dd4}\\u{dd6}\\u{dd8}-\\u{ddf}\\u{de6}-\\u{def}\\u{df2}-\\u{df3}\\u{e01}-\\u{e3a}\\u{e40}-\\u{e4e}\\u{e50}-\\u{e59}\\u{e81}-\\u{e82}\\u{e84}\\u{e86}-\\u{e8a}\\u{e8c}-\\u{ea3}\\u{ea5}\\u{ea7}-\\u{ebd}\\u{ec0}-\\u{ec4}\\u{ec6}\\u{ec8}-\\u{ece}\\u{ed0}-\\u{ed9}\\u{edc}-\\u{edf}\\u{f00}\\u{f18}-\\u{f19}\\u{f20}-\\u{f33}\\u{f35}\\u{f37}\\u{f39}\\u{f3e}-\\u{f47}\\u{f49}-\\u{f6c}\\u{f71}-\\u{f84}\\u{f86}-\\u{f97}\\u{f99}-\\u{fbc}\\u{fc6}\\u{1000}-\\u{1049}\\u{1050}-\\u{109d}\\u{10a0}-\\u{10c5}\\u{10c7}\\u{10cd}\\u{10d0}-\\u{10fa}\\u{10fc}-\\u{1248}\\u{124a}-\\u{124d}\\u{1250}-\\u{1256}\\u{1258}\\u{125a}-\\u{125d}\\u{1260}-\\u{1288}\\u{128a}-\\u{128d}\\u{1290}-\\u{12b0}\\u{12b2}-\\u{12b5}\\u{12b8}-\\u{12be}\\u{12c0}\\u{12c2}-\\u{12c5}\\u{12c8}-\\u{12d6}\\u{12d8}-\\u{1310}\\u{1312}-\\u{1315}\\u{1318}-\\u{135a}\\u{135d}-\\u{135f}\\u{1369}-\\u{137c}\\u{1380}-\\u{138f}\\u{13a0}-\\u{13f5}\\u{13f8}-\\u{13fd}\\u{1401}-\\u{166c}\\u{166f}-\\u{167f}\\u{1681}-\\u{169a}\\u{16a0}-\\u{16ea}\\u{16ee}-\\u{16f8}\\u{1700}-\\u{1715}\\u{171f}-\\u{1734}\\u{1740}-\\u{1753}\\u{1760}-\\u{176c}\\u{176e}-\\u{1770}\\u{1772}-\\u{1773}\\u{1780}-\\u{17d3}\\u{17d7}\\u{17dc}-\\u{17dd}\\u{17e0}-\\u{17e9}\\u{17f0}-\\u{17f9}\\u{180b}-\\u{180d}\\u{180f}-\\u{1819}\\u{1820}-\\u{1878}\\u{1880}-\\u{18aa}\\u{18b0}-\\u{18f5}\\u{1900}-\\u{191e}\\u{1920}-\\u{192b}\\u{1930}-\\u{193b}\\u{1946}-\\u{196d}\\u{1970}-\\u{1974}\\u{1980}-\\u{19ab}\\u{19b0}-\\u{19c9}\\u{19d0}-\\u{19da}\\u{1a00}-\\u{1a1b}\\u{1a20}-\\u{1a5e}\\u{1a60}-\\u{1a7c}\\u{1a7f}-\\u{1a89}\\u{1a90}-\\u{1a99}\\u{1aa7}\\u{1ab0}-\\u{1add}\\u{1ae0}-\\u{1aeb}\\u{1b00}-\\u{1b4c}\\u{1b50}-\\u{1b59}\\u{1b6b}-\\u{1b73}\\u{1b80}-\\u{1bf3}\\u{1c00}-\\u{1c37}\\u{1c40}-\\u{1c49}\\u{1c4d}-\\u{1c7d}\\u{1c80}-\\u{1c8a}\\u{1c90}-\\u{1cba}\\u{1cbd}-\\u{1cbf}\\u{1cd0}-\\u{1cd2}\\u{1cd4}-\\u{1cfa}\\u{1d00}-\\u{1f15}\\u{1f18}-\\u{1f1d}\\u{1f20}-\\u{1f45}\\u{1f48}-\\u{1f4d}\\u{1f50}-\\u{1f57}\\u{1f59}\\u{1f5b}\\u{1f5d}\\u{1f5f}-\\u{1f7d}\\u{1f80}-\\u{1fb4}\\u{1fb6}-\\u{1fbc}\\u{1fbe}\\u{1fc2}-\\u{1fc4}\\u{1fc6}-\\u{1fcc}\\u{1fd0}-\\u{1fd3}\\u{1fd6}-\\u{1fdb}\\u{1fe0}-\\u{1fec}\\u{1ff2}-\\u{1ff4}\\u{1ff6}-\\u{1ffc}\\u{2070}-\\u{2071}\\u{2074}-\\u{2079}\\u{207f}-\\u{2089}\\u{2090}-\\u{209c}\\u{20d0}-\\u{20f0}\\u{2102}\\u{2107}\\u{210a}-\\u{2113}\\u{2115}\\u{2119}-\\u{211d}\\u{2124}\\u{2126}\\u{2128}\\u{212a}-\\u{212d}\\u{212f}-\\u{2139}\\u{213c}-\\u{213f}\\u{2145}-\\u{2149}\\u{214e}\\u{2150}-\\u{2189}\\u{2460}-\\u{249b}\\u{24ea}-\\u{24ff}\\u{2776}-\\u{2793}\\u{2c00}-\\u{2ce4}\\u{2ceb}-\\u{2cf3}\\u{2cfd}\\u{2d00}-\\u{2d25}\\u{2d27}\\u{2d2d}\\u{2d30}-\\u{2d67}\\u{2d6f}\\u{2d7f}-\\u{2d96}\\u{2da0}-\\u{2da6}\\u{2da8}-\\u{2dae}\\u{2db0}-\\u{2db6}\\u{2db8}-\\u{2dbe}\\u{2dc0}-\\u{2dc6}\\u{2dc8}-\\u{2dce}\\u{2dd0}-\\u{2dd6}\\u{2dd8}-\\u{2dde}\\u{2de0}-\\u{2dff}\\u{2e2f}\\u{3005}-\\u{3007}\\u{3021}-\\u{302f}\\u{3031}-\\u{3035}\\u{3038}-\\u{303c}\\u{3041}-\\u{3096}\\u{3099}-\\u{309a}\\u{309d}-\\u{309f}\\u{30a1}-\\u{30fa}\\u{30fc}-\\u{30ff}\\u{3105}-\\u{312f}\\u{3131}-\\u{318e}\\u{3192}-\\u{3195}\\u{31a0}-\\u{31bf}\\u{31f0}-\\u{31ff}\\u{3220}-\\u{3229}\\u{3248}-\\u{324f}\\u{3251}-\\u{325f}\\u{3280}-\\u{3289}\\u{32b1}-\\u{32bf}\\u{3400}-\\u{4dbf}\\u{4e00}-\\u{a48c}\\u{a4d0}-\\u{a4fd}\\u{a500}-\\u{a60c}\\u{a610}-\\u{a62b}\\u{a640}-\\u{a672}\\u{a674}-\\u{a67d}\\u{a67f}-\\u{a6f1}\\u{a717}-\\u{a71f}\\u{a722}-\\u{a788}\\u{a78b}-\\u{a7dc}\\u{a7f1}-\\u{a827}\\u{a82c}\\u{a830}-\\u{a835}\\u{a840}-\\u{a873}\\u{a880}-\\u{a8c5}\\u{a8d0}-\\u{a8d9}\\u{a8e0}-\\u{a8f7}\\u{a8fb}\\u{a8fd}-\\u{a92d}\\u{a930}-\\u{a953}\\u{a960}-\\u{a97c}\\u{a980}-\\u{a9c0}\\u{a9cf}-\\u{a9d9}\\u{a9e0}-\\u{a9fe}\\u{aa00}-\\u{aa36}\\u{aa40}-\\u{aa4d}\\u{aa50}-\\u{aa59}\\u{aa60}-\\u{aa76}\\u{aa7a}-\\u{aac2}\\u{aadb}-\\u{aadd}\\u{aae0}-\\u{aaef}\\u{aaf2}-\\u{aaf6}\\u{ab01}-\\u{ab06}\\u{ab09}-\\u{ab0e}\\u{ab11}-\\u{ab16}\\u{ab20}-\\u{ab26}\\u{ab28}-\\u{ab2e}\\u{ab30}-\\u{ab5a}\\u{ab5c}-\\u{ab69}\\u{ab70}-\\u{abea}\\u{abec}-\\u{abed}\\u{abf0}-\\u{abf9}\\u{ac00}-\\u{d7a3}\\u{d7b0}-\\u{d7c6}\\u{d7cb}-\\u{d7fb}\\u{f900}-\\u{fa6d}\\u{fa70}-\\u{fad9}\\u{fb00}-\\u{fb06}\\u{fb13}-\\u{fb17}\\u{fb1d}-\\u{fb28}\\u{fb2a}-\\u{fb36}\\u{fb38}-\\u{fb3c}\\u{fb3e}\\u{fb40}-\\u{fb41}\\u{fb43}-\\u{fb44}\\u{fb46}-\\u{fbb1}\\u{fbd3}-\\u{fd3d}\\u{fd50}-\\u{fd8f}\\u{fd92}-\\u{fdc7}\\u{fdf0}-\\u{fdfb}\\u{fe00}-\\u{fe0f}\\u{fe20}-\\u{fe2f}\\u{fe70}-\\u{fe74}\\u{fe76}-\\u{fefc}\\u{ff10}-\\u{ff19}\\u{ff21}-\\u{ff3a}\\u{ff41}-\\u{ff5a}\\u{ff66}-\\u{ffbe}\\u{ffc2}-\\u{ffc7}\\u{ffca}-\\u{ffcf}\\u{ffd2}-\\u{ffd7}\\u{ffda}-\\u{ffdc}\\u{10000}-\\u{1000b}\\u{1000d}-\\u{10026}\\u{10028}-\\u{1003a}\\u{1003c}-\\u{1003d}\\u{1003f}-\\u{1004d}\\u{10050}-\\u{1005d}\\u{10080}-\\u{100fa}\\u{10107}-\\u{10133}\\u{10140}-\\u{10178}\\u{1018a}-\\u{1018b}\\u{101fd}\\u{10280}-\\u{1029c}\\u{102a0}-\\u{102d0}\\u{102e0}-\\u{102fb}\\u{10300}-\\u{10323}\\u{1032d}-\\u{1034a}\\u{10350}-\\u{1037a}\\u{10380}-\\u{1039d}\\u{103a0}-\\u{103c3}\\u{103c8}-\\u{103cf}\\u{103d1}-\\u{103d5}\\u{10400}-\\u{1049d}\\u{104a0}-\\u{104a9}\\u{104b0}-\\u{104d3}\\u{104d8}-\\u{104fb}\\u{10500}-\\u{10527}\\u{10530}-\\u{10563}\\u{10570}-\\u{1057a}\\u{1057c}-\\u{1058a}\\u{1058c}-\\u{10592}\\u{10594}-\\u{10595}\\u{10597}-\\u{105a1}\\u{105a3}-\\u{105b1}\\u{105b3}-\\u{105b9}\\u{105bb}-\\u{105bc}\\u{105c0}-\\u{105f3}\\u{10600}-\\u{10736}\\u{10740}-\\u{10755}\\u{10760}-\\u{10767}\\u{10780}-\\u{10785}\\u{10787}-\\u{107b0}\\u{107b2}-\\u{107ba}\\u{10800}-\\u{10805}\\u{10808}\\u{1080a}-\\u{10835}\\u{10837}-\\u{10838}\\u{1083c}\\u{1083f}-\\u{10855}\\u{10858}-\\u{10876}\\u{10879}-\\u{1089e}\\u{108a7}-\\u{108af}\\u{108e0}-\\u{108f2}\\u{108f4}-\\u{108f5}\\u{108fb}-\\u{1091b}\\u{10920}-\\u{10939}\\u{10940}-\\u{10959}\\u{10980}-\\u{109b7}\\u{109bc}-\\u{109cf}\\u{109d2}-\\u{10a03}\\u{10a05}-\\u{10a06}\\u{10a0c}-\\u{10a13}\\u{10a15}-\\u{10a17}\\u{10a19}-\\u{10a35}\\u{10a38}-\\u{10a3a}\\u{10a3f}-\\u{10a48}\\u{10a60}-\\u{10a7e}\\u{10a80}-\\u{10a9f}\\u{10ac0}-\\u{10ac7}\\u{10ac9}-\\u{10ae6}\\u{10aeb}-\\u{10aef}\\u{10b00}-\\u{10b35}\\u{10b40}-\\u{10b55}\\u{10b58}-\\u{10b72}\\u{10b78}-\\u{10b91}\\u{10ba9}-\\u{10baf}\\u{10c00}-\\u{10c48}\\u{10c80}-\\u{10cb2}\\u{10cc0}-\\u{10cf2}\\u{10cfa}-\\u{10d27}\\u{10d30}-\\u{10d39}\\u{10d40}-\\u{10d65}\\u{10d69}-\\u{10d6d}\\u{10d6f}-\\u{10d85}\\u{10e60}-\\u{10e7e}\\u{10e80}-\\u{10ea9}\\u{10eab}-\\u{10eac}\\u{10eb0}-\\u{10eb1}\\u{10ec2}-\\u{10ec7}\\u{10efa}-\\u{10f27}\\u{10f30}-\\u{10f54}\\u{10f70}-\\u{10f85}\\u{10fb0}-\\u{10fcb}\\u{10fe0}-\\u{10ff6}\\u{11000}-\\u{11046}\\u{11052}-\\u{11075}\\u{1107f}-\\u{110ba}\\u{110c2}\\u{110d0}-\\u{110e8}\\u{110f0}-\\u{110f9}\\u{11100}-\\u{11134}\\u{11136}-\\u{1113f}\\u{11144}-\\u{11147}\\u{11150}-\\u{11173}\\u{11176}\\u{11180}-\\u{111c4}\\u{111c9}-\\u{111cc}\\u{111ce}-\\u{111da}\\u{111dc}\\u{111e1}-\\u{111f4}\\u{11200}-\\u{11211}\\u{11213}-\\u{11237}\\u{1123e}-\\u{11241}\\u{11280}-\\u{11286}\\u{11288}\\u{1128a}-\\u{1128d}\\u{1128f}-\\u{1129d}\\u{1129f}-\\u{112a8}\\u{112b0}-\\u{112ea}\\u{112f0}-\\u{112f9}\\u{11300}-\\u{11303}\\u{11305}-\\u{1130c}\\u{1130f}-\\u{11310}\\u{11313}-\\u{11328}\\u{1132a}-\\u{11330}\\u{11332}-\\u{11333}\\u{11335}-\\u{11339}\\u{1133b}-\\u{11344}\\u{11347}-\\u{11348}\\u{1134b}-\\u{1134d}\\u{11350}\\u{11357}\\u{1135d}-\\u{11363}\\u{11366}-\\u{1136c}\\u{11370}-\\u{11374}\\u{11380}-\\u{11389}\\u{1138b}\\u{1138e}\\u{11390}-\\u{113b5}\\u{113b7}-\\u{113c0}\\u{113c2}\\u{113c5}\\u{113c7}-\\u{113ca}\\u{113cc}-\\u{113d3}\\u{113e1}-\\u{113e2}\\u{11400}-\\u{1144a}\\u{11450}-\\u{11459}\\u{1145e}-\\u{11461}\\u{11480}-\\u{114c5}\\u{114c7}\\u{114d0}-\\u{114d9}\\u{11580}-\\u{115b5}\\u{115b8}-\\u{115c0}\\u{115d8}-\\u{115dd}\\u{11600}-\\u{11640}\\u{11644}\\u{11650}-\\u{11659}\\u{11680}-\\u{116b8}\\u{116c0}-\\u{116c9}\\u{116d0}-\\u{116e3}\\u{11700}-\\u{1171a}\\u{1171d}-\\u{1172b}\\u{11730}-\\u{1173b}\\u{11740}-\\u{11746}\\u{11800}-\\u{1183a}\\u{118a0}-\\u{118f2}\\u{118ff}-\\u{11906}\\u{11909}\\u{1190c}-\\u{11913}\\u{11915}-\\u{11916}\\u{11918}-\\u{11935}\\u{11937}-\\u{11938}\\u{1193b}-\\u{11943}\\u{11950}-\\u{11959}\\u{119a0}-\\u{119a7}\\u{119aa}-\\u{119d7}\\u{119da}-\\u{119e1}\\u{119e3}-\\u{119e4}\\u{11a00}-\\u{11a3e}\\u{11a47}\\u{11a50}-\\u{11a99}\\u{11a9d}\\u{11ab0}-\\u{11af8}\\u{11b60}-\\u{11b67}\\u{11bc0}-\\u{11be0}\\u{11bf0}-\\u{11bf9}\\u{11c00}-\\u{11c08}\\u{11c0a}-\\u{11c36}\\u{11c38}-\\u{11c40}\\u{11c50}-\\u{11c6c}\\u{11c72}-\\u{11c8f}\\u{11c92}-\\u{11ca7}\\u{11ca9}-\\u{11cb6}\\u{11d00}-\\u{11d06}\\u{11d08}-\\u{11d09}\\u{11d0b}-\\u{11d36}\\u{11d3a}\\u{11d3c}-\\u{11d3d}\\u{11d3f}-\\u{11d47}\\u{11d50}-\\u{11d59}\\u{11d60}-\\u{11d65}\\u{11d67}-\\u{11d68}\\u{11d6a}-\\u{11d8e}\\u{11d90}-\\u{11d91}\\u{11d93}-\\u{11d98}\\u{11da0}-\\u{11da9}\\u{11db0}-\\u{11ddb}\\u{11de0}-\\u{11de9}\\u{11ee0}-\\u{11ef6}\\u{11f00}-\\u{11f10}\\u{11f12}-\\u{11f3a}\\u{11f3e}-\\u{11f42}\\u{11f50}-\\u{11f5a}\\u{11fb0}\\u{11fc0}-\\u{11fd4}\\u{12000}-\\u{12399}\\u{12400}-\\u{1246e}\\u{12480}-\\u{12543}\\u{12f90}-\\u{12ff0}\\u{13000}-\\u{1342f}\\u{13440}-\\u{13455}\\u{13460}-\\u{143fa}\\u{14400}-\\u{14646}\\u{16100}-\\u{16139}\\u{16800}-\\u{16a38}\\u{16a40}-\\u{16a5e}\\u{16a60}-\\u{16a69}\\u{16a70}-\\u{16abe}\\u{16ac0}-\\u{16ac9}\\u{16ad0}-\\u{16aed}\\u{16af0}-\\u{16af4}\\u{16b00}-\\u{16b36}\\u{16b40}-\\u{16b43}\\u{16b50}-\\u{16b59}\\u{16b5b}-\\u{16b61}\\u{16b63}-\\u{16b77}\\u{16b7d}-\\u{16b8f}\\u{16d40}-\\u{16d6c}\\u{16d70}-\\u{16d79}\\u{16e40}-\\u{16e96}\\u{16ea0}-\\u{16eb8}\\u{16ebb}-\\u{16ed3}\\u{16f00}-\\u{16f4a}\\u{16f4f}-\\u{16f87}\\u{16f8f}-\\u{16f9f}\\u{16fe0}-\\u{16fe1}\\u{16fe3}-\\u{16fe4}\\u{16ff0}-\\u{16ff6}\\u{17000}-\\u{18cd5}\\u{18cff}-\\u{18d1e}\\u{18d80}-\\u{18df2}\\u{1aff0}-\\u{1aff3}\\u{1aff5}-\\u{1affb}\\u{1affd}-\\u{1affe}\\u{1b000}-\\u{1b122}\\u{1b132}\\u{1b150}-\\u{1b152}\\u{1b155}\\u{1b164}-\\u{1b167}\\u{1b170}-\\u{1b2fb}\\u{1bc00}-\\u{1bc6a}\\u{1bc70}-\\u{1bc7c}\\u{1bc80}-\\u{1bc88}\\u{1bc90}-\\u{1bc99}\\u{1bc9d}-\\u{1bc9e}\\u{1ccf0}-\\u{1ccf9}\\u{1cf00}-\\u{1cf2d}\\u{1cf30}-\\u{1cf46}\\u{1d165}-\\u{1d169}\\u{1d16d}-\\u{1d172}\\u{1d17b}-\\u{1d182}\\u{1d185}-\\u{1d18b}\\u{1d1aa}-\\u{1d1ad}\\u{1d242}-\\u{1d244}\\u{1d2c0}-\\u{1d2d3}\\u{1d2e0}-\\u{1d2f3}\\u{1d360}-\\u{1d378}\\u{1d400}-\\u{1d454}\\u{1d456}-\\u{1d49c}\\u{1d49e}-\\u{1d49f}\\u{1d4a2}\\u{1d4a5}-\\u{1d4a6}\\u{1d4a9}-\\u{1d4ac}\\u{1d4ae}-\\u{1d4b9}\\u{1d4bb}\\u{1d4bd}-\\u{1d4c3}\\u{1d4c5}-\\u{1d505}\\u{1d507}-\\u{1d50a}\\u{1d50d}-\\u{1d514}\\u{1d516}-\\u{1d51c}\\u{1d51e}-\\u{1d539}\\u{1d53b}-\\u{1d53e}\\u{1d540}-\\u{1d544}\\u{1d546}\\u{1d54a}-\\u{1d550}\\u{1d552}-\\u{1d6a5}\\u{1d6a8}-\\u{1d6c0}\\u{1d6c2}-\\u{1d6da}\\u{1d6dc}-\\u{1d6fa}\\u{1d6fc}-\\u{1d714}\\u{1d716}-\\u{1d734}\\u{1d736}-\\u{1d74e}\\u{1d750}-\\u{1d76e}\\u{1d770}-\\u{1d788}\\u{1d78a}-\\u{1d7a8}\\u{1d7aa}-\\u{1d7c2}\\u{1d7c4}-\\u{1d7cb}\\u{1d7ce}-\\u{1d7ff}\\u{1da00}-\\u{1da36}\\u{1da3b}-\\u{1da6c}\\u{1da75}\\u{1da84}\\u{1da9b}-\\u{1da9f}\\u{1daa1}-\\u{1daaf}\\u{1df00}-\\u{1df1e}\\u{1df25}-\\u{1df2a}\\u{1e000}-\\u{1e006}\\u{1e008}-\\u{1e018}\\u{1e01b}-\\u{1e021}\\u{1e023}-\\u{1e024}\\u{1e026}-\\u{1e02a}\\u{1e030}-\\u{1e06d}\\u{1e08f}\\u{1e100}-\\u{1e12c}\\u{1e130}-\\u{1e13d}\\u{1e140}-\\u{1e149}\\u{1e14e}\\u{1e290}-\\u{1e2ae}\\u{1e2c0}-\\u{1e2f9}\\u{1e4d0}-\\u{1e4f9}\\u{1e5d0}-\\u{1e5fa}\\u{1e6c0}-\\u{1e6de}\\u{1e6e0}-\\u{1e6f5}\\u{1e6fe}-\\u{1e6ff}\\u{1e7e0}-\\u{1e7e6}\\u{1e7e8}-\\u{1e7eb}\\u{1e7ed}-\\u{1e7ee}\\u{1e7f0}-\\u{1e7fe}\\u{1e800}-\\u{1e8c4}\\u{1e8c7}-\\u{1e8d6}\\u{1e900}-\\u{1e94b}\\u{1e950}-\\u{1e959}\\u{1ec71}-\\u{1ecab}\\u{1ecad}-\\u{1ecaf}\\u{1ecb1}-\\u{1ecb4}\\u{1ed01}-\\u{1ed2d}\\u{1ed2f}-\\u{1ed3d}\\u{1ee00}-\\u{1ee03}\\u{1ee05}-\\u{1ee1f}\\u{1ee21}-\\u{1ee22}\\u{1ee24}\\u{1ee27}\\u{1ee29}-\\u{1ee32}\\u{1ee34}-\\u{1ee37}\\u{1ee39}\\u{1ee3b}\\u{1ee42}\\u{1ee47}\\u{1ee49}\\u{1ee4b}\\u{1ee4d}-\\u{1ee4f}\\u{1ee51}-\\u{1ee52}\\u{1ee54}\\u{1ee57}\\u{1ee59}\\u{1ee5b}\\u{1ee5d}\\u{1ee5f}\\u{1ee61}-\\u{1ee62}\\u{1ee64}\\u{1ee67}-\\u{1ee6a}\\u{1ee6c}-\\u{1ee72}\\u{1ee74}-\\u{1ee77}\\u{1ee79}-\\u{1ee7c}\\u{1ee7e}\\u{1ee80}-\\u{1ee89}\\u{1ee8b}-\\u{1ee9b}\\u{1eea1}-\\u{1eea3}\\u{1eea5}-\\u{1eea9}\\u{1eeab}-\\u{1eebb}\\u{1f100}-\\u{1f10c}\\u{1fbf0}-\\u{1fbf9}\\u{20000}-\\u{2a6df}\\u{2a700}-\\u{2b81d}\\u{2b820}-\\u{2cead}\\u{2ceb0}-\\u{2ebe0}\\u{2ebf0}-\\u{2ee5d}\\u{2f800}-\\u{2fa1d}\\u{30000}-\\u{3134a}\\u{31350}-\\u{33479}\\u{e0100}-\\u{e01ef}"
    const normal = String(texto || '').normalize('NFC').replace(/\u00ad/g, '')
    if (normal.length > 5000000) return 0
    const regex = new RegExp('['+N+']+(?:[.,]['+N+']+)+|['+LN+']['+LMN+']*(?:[-‐‑\'’]['+LN+']['+LMN+']*)*','gu')
    let n = 0
    while (regex.exec(normal)) { if (++n > 1000000) return 0 }
    return n
  }

    const arquivo = listar(
      app,
      'arquivos',
      "obra = {:id} && tipo = 'manuscrito'",
      '-created,-id',
      1,
      { id: obra.id },
    )[0]
    let ultimo = arquivo
      ? listar(app, 'metricas_obra', 'obra_id = {:id} && arquivo_id = {:arquivo}', '-updated', 1, {
          id: obra.id,
          arquivo: arquivo.id,
        })[0]
      : null
    const exigirV2 = !!app.findCollectionByNameOrId('metricas_obra').fields?.getByName('versao_contagem')
    // Obras antigas: extrai somente o arquivo atual quando não há medida registrada.
    // Sem IA, sem rede e sem guardar o texto. Falha explícita, nunca assume 60 mil.
    if (arquivo && (!ultimo || !ultimo.getInt('caracteres_com_espacos') || (exigirV2 && ultimo.getString('versao_contagem') !== 'palavras_v2'))) {
      try {
        const nome = arquivo.getString('arquivo')
        let texto = ''
        if (/\.txt$/i.test(nome)) {
          // TXT: leitura integral, independente do conversor Skip.
          let fsys, reader
          try {
            fsys = app.newFilesystem()
            const chave = arquivo.baseFilesPath() + '/' + nome
            reader =
              typeof fsys.getReader === 'function' ? fsys.getReader(chave) : fsys.getFile(chave)
            texto = toString(reader)
          } finally {
            try {
              if (reader) reader.close()
            } finally {
              if (fsys) fsys.close()
            }
          }
        } else if (nome) {
          const conv = { markdown: require(__hooks + '/lib/documentos_nativo.js').extrair(app, arquivo, 'arquivo') }
          texto = typeof conv === 'string' ? conv : String((conv && conv.markdown) || '')
        }
        texto = String(texto).replace(/^\uFEFF/, '')
        const palavras = exigirV2 ? contarPalavrasV2(texto) : texto.split(/\s+/).filter(w => /[a-zA-Z0-9\u0080-\uffff]/.test(w)).length
        if (texto.trim() && palavras) {
          ultimo = ultimo || new Record(app.findCollectionByNameOrId('metricas_obra'))
          ultimo.set('obra_id', obra.id)
          ultimo.set('arquivo_id', arquivo.id)
          ultimo.set('palavras', palavras)
          if (exigirV2) ultimo.set('versao_contagem', 'palavras_v2')
          ultimo.set('caracteres_com_espacos', texto.length)
          ultimo.set('laudas', Math.ceil(texto.length / 1800))
          app.save(ultimo)
        } else ultimo = null
      } catch (_) {
        ultimo = null
      }
    }
    const medicaoAutomatica = !!(
      ultimo &&
      ultimo.getInt('caracteres_com_espacos') > 0 &&
      ultimo.getInt('palavras') > 0 && (!exigirV2 || ultimo.getString('versao_contagem') === 'palavras_v2')
    )
    const palavras = medicaoAutomatica ? ultimo.getInt('palavras') : 0
    const caracteres = medicaoAutomatica ? ultimo.getInt('caracteres_com_espacos') : 0
    const paginas = medicaoAutomatica ? ultimo.getInt('paginas_estimadas') : 0
    const rx = listar(app, 'raio_x', 'obra = {:id}', '-created', 1, { id: obra.id })[0]
    const nota = rx ? rx.getInt('nota_prontidao') / 10 : null
    const contratados = listar(
      app,
      'pedidos',
      'obra = {:id} && estado != "cancelado"',
      '-created',
      200,
      { id: obra.id },
    ).map((p) => {
      try {
        return app.findRecordById('servicos', p.getString('servico')).getString('codigo')
      } catch (_) {
        return ''
      }
    })
    return {
      palavras,
      caracteres,
      paginas,
      medicaoAutomatica,
      arquivo: arquivo ? arquivo.id : '',
      nota,
      raioX: rx ? rx.id : '',
      contratados,
      nivelSugerido: nota === null ? 0 : nota <= 5 ? 3 : nota <= 7 ? 2 : nota < 10 ? 1 : 0,
    }
  }
  // Motor puro: nada de preço enviado pelo navegador. Quantidades explicitamente
  // informadas/confirmadas, 1.800 caracteres por lauda, arredondamento para cima.
  function calcular(input, cat, contexto) {
    const v2 = contexto.metodologia === 'v2_palavras'
    if (!contexto.raioX) throw new Error('Aguarde o Raio-X antes de solicitar orçamento.')
    if (
      !Array.isArray(input.servicos) ||
      input.servicos.length > 12 ||
      input.servicos.some(
        (c) => typeof c !== 'string' || !extras.concat(preparos, ['parecer']).includes(c),
      ) ||
      new Set(input.servicos).size !== input.servicos.length ||
      !input.servicos.length
    )
      throw new Error('Selecione serviços válidos.')
    if (v2 && input.servicos.includes('isbn_ficha')) throw new Error('Taxas externas não integram este orçamento.')
    let palavras = contexto.medicaoAutomatica ? contexto.palavras : input.palavras,
      caracteres = contexto.medicaoAutomatica ? contexto.caracteres : input.caracteres,
      paginas = input.paginas,
      exemplares = input.exemplares
    if (
      !inteiro(palavras, 0, 5000000) ||
      !inteiro(caracteres, 0, 30000000) ||
      !inteiro(paginas, 0, 100000) ||
      !inteiro(exemplares, 0, 100000)
    )
      throw new Error('Informe quantidades inteiras dentro dos limites.')
    let codigos = input.servicos.slice()
    const jaParecer = contexto.contratados.some((c) => pareceres.includes(c))
    if (codigos.includes('parecer')) {
      if (!palavras)
        throw new Error('Informe a quantidade de palavras do manuscrito completo para o parecer.')
      if (jaParecer) throw new Error('Já existe um parecer registrado. Não solicite novamente.')
      codigos = codigos.map((c) =>
        c === 'parecer'
          ? palavras <= 60000
            ? pareceres[0]
            : palavras <= 120000
              ? pareceres[1]
              : pareceres[2]
          : c,
      )
    }
    if (codigos.filter((c) => preparos.includes(c)).length > 1)
      throw new Error('Escolha apenas um nível de preparação.')
    if (codigos.some((c) => contexto.contratados.includes(c)))
      throw new Error('Há serviço já registrado para esta obra. Solicite ajuste à equipe.')
    if (
      codigos.some((c) => preparos.includes(c)) &&
      contexto.contratados.some((c) => preparos.includes(c))
    )
      throw new Error(
        'Já existe preparação registrada. A equipe precisa avaliar uma mudança de nível.',
      )
    const laudas = Math.ceil(caracteres / 1800)
    const itens = codigos.map((c) => {
      let s = cat.find((x) => x.codigo === c)
      if (!s) throw new Error('Serviço indisponível no catálogo.')
      if (v2 && c === 'diagramacao' && input.composicaoEspecial === true) {
        s = {...s, unidade:'projeto',tipo:'cotacao',cotacao:true,min:null,max:null, composicaoEspecial:true}
      }
      const q =
        s.unidade === 'mil_palavras' ? palavras :
        s.unidade === 'lauda' || s.unidade === 'lauda_1800'
          ? laudas
          : s.unidade === 'pagina'
            ? paginas
            : s.unidade === 'exemplar'
              ? exemplares
              : 1
      if (!q) throw new Error('Informe a quantidade para ' + s.nome + '.')
      const baseQuantidade = s.unidade === 'mil_palavras' ? 1000 : 1
      const valorProporcional = (taxa) => Math.round(taxa * q / baseQuantidade)
      const min = s.cotacao || s.min === null ? null : valorProporcional(s.min),
        max = s.cotacao || s.max === null ? null : valorProporcional(s.max)
      if ((min !== null && !inteiro(min, 1, MAX)) || (max !== null && !inteiro(max, 1, MAX)))
        throw new Error('Valor excede o limite de orçamento.')
      return { ...s, quantidade:q, ...(v2?{baseQuantidade}:{}), subtotalMin:min, subtotalMax:max }
    })
    // V1 conserva a regra histórica com ISBN/publicação. V2: parecer, um único
    // nível de preparação, miolo e capa na MESMA proposta. Não há crédito
    // automático por parecer contratado antes; impressão e taxas são separadas.
    const completo =
      codigos.filter((c) => preparos.includes(c)).length === 1 &&
      (v2 ? ['diagramacao', 'capa'] : ['diagramacao', 'capa', 'isbn_ficha'])
        .every((c) => codigos.includes(c))
    const p = itens.find((s) => pareceres.includes(s.codigo))
    const abate = !!(completo && p && !p.cotacao)
    // O parecer integralmente abatido não contribui nem com o mínimo nem com o
    // teto. Acima de 120 mil palavras ainda recebe valor final do editor, mas
    // sua faixa aberta não torna o preço líquido do pacote indeterminado.
    const liquidos = v2 && abate ? itens.filter(s=>s !== p) : itens
    const somar = (key) => liquidos.reduce((n, s) => n + (s[key] || 0), 0)
    const minimo = somar('subtotalMin') - (!v2 && abate ? p.subtotalMin : 0),
      maximo = v2 && liquidos.some(s=>s.tipo==='a_partir') ? null : somar('subtotalMax') - (!v2 && abate ? p.subtotalMax : 0)
    if (!inteiro(minimo, 0, MAX) || (maximo !== null && !inteiro(maximo, minimo, MAX)))
      throw new Error('Total fora do limite.')
    return {
      ...(v2?{versao:'v2_palavras'}:{}),
      palavras,
      caracteres,
      laudas,
      paginas,
      exemplares,
      medicaoAutomatica: !!contexto.medicaoAutomatica,
      arquivo: contexto.arquivo || '',
      itens,
      abate,
      minimo,
      maximo,
      pendentes: liquidos.filter((s) => s.cotacao || s.tipo === 'a_partir').length,
    }
  }
  function notificar(app, destinatario, titulo, conteudo) {
    const n = new Record(app.findCollectionByNameOrId('notificacoes'))
    n.set('destinatario', destinatario)
    n.set('titulo', titulo)
    n.set('conteudo', conteudo)
    app.save(n)
  }
  // Apenas avisos internos: nenhum e-mail, IA, pagamento ou cobrança neste fluxo.
  function avisarEquipe(app, titulo) {
    const pessoas = listar(
      app,
      'users',
      "(role = 'editor' || role = 'admin') && verified = true",
      '',
      100,
      {},
    )
    pessoas.forEach((p) =>
      notificar(app, p.id, titulo, 'Confira a seção Orçamentos na área editorial.'),
    )
  }
  let erroPublico = null
  function falha(message, code = 400) {
    erroPublico = { message, code }
    throw new Error(message)
  }
  let resposta
  try {
    e.app.runInTransaction((tx) => {
      let obra, autor
      try {
        obra = tx.findRecordById('obras', id)
        autor = autorDaObra(tx, obra)
      } catch (_) {
        falha('Obra não encontrada.', 404)
      }
      if (!autor || obra.getBool('exclusao_logica') || (!editor && autor !== e.auth.id))
        falha('Obra não encontrada.', 404)
      if (d.acao === 'contexto') {
        const cat = catalogo(tx)
        const metodologia = cat.some(s=>s.unidade==='mil_palavras')?'v2_palavras':'v1_laudas'
        resposta = { contexto: {...dadosObra(tx, obra), metodologia}, catalogo: cat }
        return
      }
      if (d.acao === 'simular' || d.acao === 'solicitar') {
        if (editor) falha('A solicitação deve partir da conta do autor.', 403)
        const ctx = dadosObra(tx, obra)
        let plano
        try {
          const cat = catalogo(tx)
          const metodologia = cat.some(s=>s.unidade==='mil_palavras')?'v2_palavras':'v1_laudas'
          plano = calcular(d,cat,{...ctx,metodologia})
        } catch (err) {
          falha(String(err.message))
        }
        if (d.acao === 'simular') {
          resposta = { plano }
          return
        }
        const abertos = listar(
          tx,
          'apo_orcamentos',
          "obra = {:id} && (estado = 'solicitado' || estado = 'validado' || estado = 'ajustes')",
          '',
          1,
          { id },
        )
        if (abertos.length) falha('Já existe uma proposta em análise. Atualize o histórico.', 409)
        const q = new Record(tx.findCollectionByNameOrId('apo_orcamentos'))
        q.set('obra', id)
        q.set('autor', autor)
        q.set('chave_aberta', id)
        q.set('estado', 'solicitado')
        q.set('revisao', 1)
        q.set('estimativa', JSON.stringify(plano))
        tx.save(q)
        avisarEquipe(tx, 'Novo orçamento solicitado')
        resposta = { message: 'Solicitação registrada. Aguarde a validação da equipe.', id: q.id }
        return
      }
      let q
      try {
        q = tx.findRecordById('apo_orcamentos', String(d.orcamento || ''))
      } catch (_) {
        falha('Proposta não encontrada.', 404)
      }
      if (q.getString('obra') !== id || q.getString('autor') !== autor)
        falha('Proposta não encontrada.', 404)
      if (q.getInt('revisao') !== d.revisao) falha('A proposta mudou. Atualize a página.', 409)
      const status = q.getString('estado')
      const observacao = typeof d.comentario === 'string' ? d.comentario.trim() : ''
      if (observacao.length > 4000) falha('Comentário muito longo.')
      if (d.acao === 'validar') {
        if (!editor) falha('Apenas a equipe pode validar.', 403)
        if (!['solicitado', 'ajustes', 'validado'].includes(status))
          falha('Proposta já encerrada.', 409)
        const plano = JSON.parse(q.getString('estimativa'))
        const v2 = plano.versao === 'v2_palavras'
        // Snapshots anteriores à aprovação não são recalculados silenciosamente.
        if(v2 && plano.abatimentoPendente) falha('Esta estimativa é anterior à definição da política comercial. A equipe deve solicitar nova estimativa.',409)
        const contextoMedido = dadosObra(tx, obra)
        if (v2 && contextoMedido.medicaoAutomatica && plano.palavras !== contextoMedido.palavras && plano.itens.some(s=>preparos.includes(s.codigo)||pareceres.includes(s.codigo))) falha('A contagem integral foi atualizada. Solicite nova estimativa.',409)
        if (plano.arquivo && plano.arquivo !== contextoMedido.arquivo)
          falha('O manuscrito mudou. Recuse a proposta e solicite uma nova estimativa.', 409)
        if (!Array.isArray(d.itens) || d.itens.length !== plano.itens.length)
          falha('Valide todos os itens.')
        if (d.confirmado !== true)
          falha('Confirme a conferência das quantidades, escopo, valores e prazos.')
        const itens = plano.itens.map((s, i) => {
          const v = d.itens[i]
          if (
            !v ||
            v.codigo !== s.codigo ||
            !inteiro(v.valor, 1, MAX) ||
            !inteiro(v.prazo, 1, 3650) ||
            !inteiro(v.quantidade, 1, v2 && s.unidade==='mil_palavras'?5000000:100000) ||
            (['fixo', 'obra', 'pacote', 'projeto'].includes(s.unidade) && v.quantidade !== 1)
          )
            falha('Informe valor total positivo e prazo de cada serviço.')
          if(v2 && (s.unidade==='mil_palavras' || (s.unidade==='pagina' && !s.cotacao))){
            const base = s.unidade==='mil_palavras'?1000:1
            if (s.unidade==='mil_palavras' && v.quantidade !== plano.palavras)
              falha('A contagem de palavras mudou. Solicite nova estimativa conferida.')
            if(!inteiro(v.taxaBaseCentavos,s.min,s.max) || v.valor!==Math.round(v.quantidade*v.taxaBaseCentavos/base))
              falha('Informe taxa na faixa e total proporcional à quantidade conferida.')
            return {...s, quantidade:v.quantidade,valor:v.valor,prazo:v.prazo,
              taxaBaseCentavos:v.taxaBaseCentavos,baseQuantidade:base}
          }
          if(v2 && !s.cotacao && s.unidade!=='mil_palavras' &&
             (v.valor<s.subtotalMin || (s.subtotalMax!==null && v.valor>s.subtotalMax)))
             falha('Informe valor conforme a faixa ou a partir do mínimo indicado.')
          return { ...s, quantidade: v.quantidade, valor: v.valor, prazo: v.prazo }
        })
        const p = itens.find((s) => pareceres.includes(s.codigo))
        const abatimento = plano.abate && p ? p.valor : 0
        const total = itens.reduce((n, s) => n + s.valor, 0) - abatimento
        if (!inteiro(total, 1, MAX)) falha('Total inválido.')
        // Se o parecer já foi pago fora do sistema, o crédito deve ser
        // analisado separadamente; nunca aplicar desconto duas vezes.
        let validadeDias = 15
        try {
          const v = listar(
            tx,
            'parametros_orcamento',
            "chave = 'validade_orcamento_dias'",
            '',
            1,
            {},
          )[0]
          const n = v ? Number(v.getString('valor')) : 0
          if (inteiro(n, 1, 90)) validadeDias = n
        } catch (_) {}
        const validade = new Date(Date.now() + validadeDias * 86400000).toISOString()
        q.set('editor', e.auth.id)
        q.set('estado', 'validado')
        q.set('proposta', JSON.stringify({ ...(v2?{versao:'v2_palavras'}:{}), itens, total, abatimento, observacao }))
        q.set('validade', validade)
        q.set('revisao', q.getInt('revisao') + 1)
        q.set('comentario', '')
        tx.save(q)
        notificar(
          tx,
          autor,
          'Orçamento validado',
          'Sua proposta editorial está disponível em Minha Área.',
        )
        resposta = { message: 'Proposta disponibilizada ao autor.' }
        return
      }
      if (editor) falha('A resposta deve partir da conta do autor.', 403)
      if (!['aceitar', 'ajustes', 'recusar'].includes(d.acao)) falha('Ação inválida.')
      if (status !== 'validado') falha('A proposta não está aguardando resposta.', 409)
      if (d.acao === 'aceitar') {
        if (d.confirmado !== true) falha('Confirme o aceite da proposta.')
        const validade = Date.parse(q.getString('validade').replace(' ', 'T'))
        if (!Number.isFinite(validade) || validade < Date.now())
          falha('Proposta vencida. Solicite atualização.', 409)
        const proposta = JSON.parse(q.getString('proposta'))
        const contextoAtual = dadosObra(tx, obra)
        const estimativa = JSON.parse(q.getString('estimativa'))
        if (proposta.versao==='v2_palavras' && contextoAtual.medicaoAutomatica && estimativa.palavras!==contextoAtual.palavras && estimativa.itens.some(s=>preparos.includes(s.codigo)||pareceres.includes(s.codigo))) falha('A contagem integral foi atualizada. Solicite ajustes.',409)
        if (estimativa.arquivo && estimativa.arquivo !== contextoAtual.arquivo)
          falha('O manuscrito mudou. Solicite ajustes.', 409)
        const existentes = contextoAtual.contratados
        if (
          proposta.itens.some(
            (s) =>
              existentes.includes(s.codigo) ||
              (pareceres.includes(s.codigo) && existentes.some((c) => pareceres.includes(c))) ||
              (preparos.includes(s.codigo) && existentes.some((c) => preparos.includes(c))),
          )
        )
          falha('Há serviços já registrados. Solicite ajustes à equipe.', 409)
        proposta.itens.forEach((s) => {
          const serv = tx.findRecordById('servicos', s.id)
          if (!serv.getBool('ativo') || serv.getString('codigo') !== s.codigo)
            falha('Catálogo alterado. Solicite nova proposta.', 409)
          const desconto = pareceres.includes(s.codigo) ? proposta.abatimento : 0
          const p = new Record(tx.findCollectionByNameOrId('pedidos'))
          p.set('obra', id)
          p.set('servico', s.id)
          p.set('estado', 'aprovado')
          p.set('status', 'aceito')
          p.set('preco_centavos', s.valor - desconto)
          p.set('total_firme_centavos', s.valor - desconto)
          p.set('abatimento_parecer_centavos', desconto)
          p.set('prazo_dias_uteis', s.prazo)
          p.set('validade_ate', q.getString('validade'))
          tx.save(p)
          const item = new Record(tx.findCollectionByNameOrId('pedido_itens'))
          item.set('pedido_id', p.id)
          item.set('servico_codigo', s.codigo)
          item.set('quantidade', s.quantidade)
          const versaoV2 = proposta.versao === 'v2_palavras'
          if (versaoV2) {
            item.set('versao_calculo','v2_palavras')
            item.set('unidade_snapshot',s.unidade)
            item.set('base_quantidade',s.baseQuantidade || 1)
            item.set('taxa_base_centavos',s.taxaBaseCentavos || (s.quantidade===1?s.valor:0))
            item.set('preco_referencia_id',s.precoReferenciaId || '')
          }
          item.set('preco_unitario_centavos', versaoV2 && s.taxaBaseCentavos?
            s.taxaBaseCentavos:Math.round(s.valor / s.quantidade))
          item.set('subtotal_centavos', s.valor - desconto)
          item.set('prazo_min_dias_uteis', s.prazo)
          item.set('prazo_max_dias_uteis', s.prazo)
          tx.save(item)
        })
      }
      if (d.acao === 'ajustes' && !observacao) falha('Descreva os ajustes desejados.')
      if (d.acao !== 'ajustes') q.set('chave_aberta', '')
      q.set(
        'estado',
        d.acao === 'aceitar' ? 'aceito' : d.acao === 'ajustes' ? 'ajustes' : 'recusado',
      )
      q.set('comentario', observacao)
      q.set('respondida_em', new Date().toISOString())
      q.set('revisao', q.getInt('revisao') + 1)
      tx.save(q)
      avisarEquipe(
        tx,
        d.acao === 'aceitar'
          ? 'Proposta aceita pelo autor'
          : d.acao === 'ajustes'
            ? 'Autor pediu ajustes no orçamento'
            : 'Proposta recusada pelo autor',
      )
      resposta = { message: 'Resposta registrada. Não houve cobrança automática.' }
    })
    return e.json(200, resposta)
  } catch (err) {
    if (erroPublico) return e.json(erroPublico.code, { message: erroPublico.message })
    console.log('APO_ORCAMENTOS falha na operação; transação revertida.')
    return e.json(500, {
      message: 'Não foi possível concluir o orçamento. Nenhuma operação parcial foi confirmada.',
    })
  }
})

routerAdd('GET','/backend/v1/catalogo-editorial',function(e){
  // Contrato V9: callbacks Skip isolados; bloco idêntico no GET e POST.
  function catalogoV2(app) {
    const versao = 'v2_palavras'
    const param = app.findRecordsByFilter('parametros_orcamento',
      "chave = 'metodologia_precificacao_v2'", '', 2, 0)
    if (!param.length) return null
    if (param.length !== 1 || param[0].getString('valor') !== versao)
      throw new Error('Versão comercial indisponível.')
    const lista = [
      ['parecer_ate_60k','Parecer até 60 mil palavras','fixo','faixa'],
      ['parecer_60k_120k','Parecer de 60.001 a 120 mil palavras','fixo','faixa'],
      ['parecer_acima_120k','Parecer acima de 120 mil palavras','fixo','a_partir'],
      ['preparacao_nivel_1','Revisão','mil_palavras','faixa'],
      ['preparacao_nivel_2','Preparação','mil_palavras','faixa'],
      ['preparacao_nivel_3','Edição aprofundada','mil_palavras','faixa'],
      ['diagramacao','Diagramação do miolo','pagina','faixa'],
      ['capa','Capa','projeto','faixa'],
      ['ebook_epub','EPUB responsivo','projeto','faixa'],
      ['impressao','Impressão','exemplar','cotacao'],
      ['taxa_isbn_cbl','ISBN (CBL)','fixo','referencia_externa'],
      ['taxa_ficha_cbl','Ficha catalográfica (CBL)','fixo','referencia_externa'],
    ]
    const agora = new Date().toISOString().replace('T',' ')
    return lista.map(([codigo,nome,unidade,tipo])=>{
      const linhas=app.findRecordsByFilter('tabela_precos',
        "servico_codigo = {:codigo} && ativo = true && vigente_de <= {:agora} && (vigente_ate = '' || vigente_ate >= {:agora})",
        '', 2, 0, {codigo,agora})
      if(linhas.length!==1) throw new Error('Vigência comercial ausente/ambígua.')
      const p=linhas[0]
      if(p.getString('versao_metodologia')!==versao || p.getString('unidade')!==unidade ||
        p.getString('tipo_precificacao')!==tipo) throw new Error('Catálogo comercial inconsistente.')
      const min=p.getInt('preco_min_centavos'),max=p.getInt('preco_max_centavos')
      if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max<0||
         min>1000000000||max>1000000000||
         (tipo==='faixa'&&(!min||max<min))||
         (tipo==='referencia_externa'&&(!min||max!==min))||
         (tipo==='a_partir'&&(!min||max!==0))||
         (tipo==='cotacao'&&(min!==0||max!==0)))
        throw new Error('Tarifa comercial inválida.')
      const externo=tipo==='referencia_externa'
      let service
      if(!externo){
        const ss=app.findRecordsByFilter('servicos','codigo = {:codigo} && ativo = true','',2,0,{codigo})
        if(ss.length!==1 || ss[0].getString('unidade')!==unidade) throw new Error('Serviço comercial inconsistente.')
        service=ss[0]
      }
      return {
        codigo,nome,unidade,tipo,min:tipo==='cotacao'?null:min,
        max:tipo==='cotacao'||tipo==='a_partir'?null:max,
        id:service?service.id:'', precoReferenciaId:p.id,
        vigenteDe:p.getString('vigente_de'), cotacao:tipo==='cotacao',
        prazoMin:0,prazoMax:0,
        fonte:externo?p.getString('fonte_referencia'):undefined,
        dataReferencia:externo?p.getString('data_referencia'):undefined,
      }
    })
  }
  // Fim do contrato V9.
  try {
    const cat=catalogoV2(e.app)
    if(!cat)return e.json(503,{message:'Catálogo editorial em atualização.'})
    return e.json(200,{versao:'v2_palavras',servicos:cat.map(s=>({
      codigo:s.codigo,nome:s.nome,unidade:s.unidade,tipo:s.tipo,min:s.min,max:s.max,
      ...(s.tipo==='referencia_externa'?{fonte:s.fonte,dataReferencia:s.dataReferencia}:{})
    }))})
  } catch (_) {return e.json(503,{message:'Catálogo editorial indisponível.'})}
})

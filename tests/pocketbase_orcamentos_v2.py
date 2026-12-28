"""PocketBase 0.26.6, banco e arquivos inteiramente fictícios. API somente loopback."""
import re,json,os,shutil,socket,sqlite3,subprocess,tempfile,time,urllib.request,urllib.error
from pathlib import Path
from contextlib import contextmanager
ROOT=Path(__file__).resolve().parents[1];PB=Path(os.environ["APO_POCKETBASE_BIN"]).resolve();ENV={"PATH":os.environ.get("PATH",""),"HOME":""};PW="ApoFixtureV2Only123!"
OP=urllib.request.build_opener(urllib.request.ProxyHandler({}))
MIG="0039_metodologia_comercial_palavras.js"
def read(db,sql):
    with sqlite3.connect(db.as_uri()+"?immutable=1",uri=True) as c:return c.execute(sql).fetchall()
def run(tmp):
    d=Path(tmp);hooks=d/"hooks";migrations=d/"migrations";data=d/"data";hooks.mkdir();migrations.mkdir()
    shutil.copy(ROOT/"pocketbase/hooks/apo_orcamentos.js",hooks/"apo_orcamentos.pb.js")
    shutil.copy(ROOT/"tests/fixtures/0001_apo_orcamento_fixture.js",migrations)
    shutil.copy(ROOT/"pocketbase/migrations/0037_apo_orcamento_comercial.js",migrations)
    args=[str(PB),"--dir="+str(data),"--hooksDir="+str(hooks),"--migrationsDir="+str(migrations)]
    subprocess.run(args+["migrate","up"],env=ENV,check=True)
    subprocess.run(args+["superuser","upsert","fixture@example.invalid",PW],env=ENV,check=True)
    @contextmanager
    def server():
      with socket.socket() as sock:sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
      base=f"http://127.0.0.1:{port}"
      with (d/"server.log").open("w+") as log:
        proc=subprocess.Popen(args+["serve",f"--http=127.0.0.1:{port}","--hooksWatch=false"],env=ENV,stdout=log,stderr=log)
        def req(path,method="GET",body=None,token=None,expected=(200,)):
          headers={"Content-Type":"application/json"}
          if token:headers["Authorization"]=token
          r=urllib.request.Request(base+path,data=None if body is None else json.dumps(body).encode(),headers=headers,method=method)
          try:
            with OP.open(r,timeout=8) as resp:status,raw=resp.status,resp.read()
          except urllib.error.HTTPError as ex:status,raw=ex.code,ex.read()
          assert status in expected,(method,path,status,raw[:500]);return json.loads(raw)
        try:
          for _ in range(60):
            try:req("/api/health");break
            except OSError:
              if proc.poll() is not None:raise RuntimeError("PB encerrou")
              time.sleep(.25)
          else:raise RuntimeError("PB não iniciou")
          yield req
        except Exception:
          log.flush();log.seek(0);print(log.read()[-8000:]);raise
        finally:
          proc.terminate()
          try:proc.wait(timeout=5)
          except subprocess.TimeoutExpired:proc.kill();proc.wait()
    def coll(n):return "/api/collections/"+n+"/records"
    def login(req,name,email):return req("/api/collections/"+name+"/auth-with-password","POST",{"identity":email,"password":PW})["token"]
    def user(req,admin,name,role):
      email=name+"@example.invalid"
      id=req(coll("users"),"POST",{"email":email,"password":PW,"passwordConfirm":PW,"role":role,"verified":True},admin)["id"]
      return id,login(req,"users",email)
    def work(req,admin,author_id,name,words):
      obra=req(coll("obras"),"POST",{"titulo":name,"autor_id":author_id,"palavras":words},admin)["id"]
      arquivo=req(coll("arquivos"),"POST",{"obra":obra,"tipo":"manuscrito"},admin)["id"]
      req(coll("raio_x"),"POST",{"obra":obra,"nota_prontidao":65,"status":"pronto","versao":"v1"},admin)
      return obra,arquivo
    def action(req,obra,token,acao,expected=(200,),**kw):return req("/backend/v1/orcamentos/"+obra+"/acao","POST",{"acao":acao,**kw},token,expected)
    def validar(req,obra,editor,plan,qid,rev=1,expected=(200,),wrong=False):
      itens=[]
      for i in plan["itens"]:
         item={"codigo":i["codigo"],"valor":i["subtotalMin"] or 50000,"prazo":5,"quantidade":i["quantidade"]}
         if plan.get("versao")=="v2_palavras" and i["unidade"] in ("mil_palavras","pagina") and not i["cotacao"]:
           item["taxaBaseCentavos"]=i["min"]
         if wrong:item["valor"]+=1
         itens.append(item)
      return action(req,obra,editor,"validar",expected,orcamento=qid,revisao=rev,itens=itens,confirmado=True)
    with server() as req:
      admin=login(req,"_superusers","fixture@example.invalid")
      aid,author=user(req,admin,"autor","autor");_,editor=user(req,admin,"editor","editor")
      old,oldfile=work(req,admin,aid,"Legado",50000)
      req(coll("metricas_obra"),"POST",{"obra_id":old,"arquivo_id":oldfile,"palavras":50000,"caracteres_com_espacos":306000},admin)
      arg={"palavras":50000,"caracteres":306000,"paginas":160,"exemplares":0,"servicos":["parecer","preparacao_nivel_2","diagramacao","capa","isbn_ficha"]}
      oldplan=action(req,old,author,"simular",**arg)["plano"]
      assert oldplan["abate"] and oldplan["minimo"]==477000
      qid=action(req,old,author,"solicitar",**arg)["id"]
      validar(req,old,editor,oldplan,qid)
      oldquote=req(coll("apo_orcamentos")+"/"+qid,token=author)
      req("/backend/v1/catalogo-editorial",expected=(503,))
    # Preserve exact synthetic baseline and test restore separately, no real data.
    (data/"storage").mkdir(exist_ok=True)
    (data/"storage"/"sentinela.txt").write_bytes(b"arquivo exclusivamente ficticio para integridade")
    backup=d/"fixture-backup";shutil.copytree(data,backup)
    db=data/"data.db";history=read(db,"SELECT file,applied FROM _migrations ORDER BY file")
    oldprices=read(db,"SELECT id,servico_codigo,unidade,preco_min_centavos,preco_max_centavos FROM tabela_precos ORDER BY id")
    oldrows=read(db,"SELECT id,estimativa,proposta,estado,revisao FROM apo_orcamentos")
    shutil.copy(ROOT/"pocketbase/migrations"/MIG,migrations)
    subprocess.run(args+["migrate","up"],env=ENV,check=True)
    after=read(db,"SELECT file,applied FROM _migrations ORDER BY file")
    assert set(after)-set(history) and set([r[0] for r in after])-set([r[0] for r in history])=={MIG}
    assert all(row in after for row in history)
    assert all(row in read(db,"SELECT id,servico_codigo,unidade,preco_min_centavos,preco_max_centavos FROM tabela_precos ORDER BY id") for row in oldprices)
    assert read(db,"SELECT id,estimativa,proposta,estado,revisao FROM apo_orcamentos")==oldrows
    with server() as req:
      admin=login(req,"_superusers","fixture@example.invalid");author=login(req,"users","autor@example.invalid");editor=login(req,"users","editor@example.invalid")
      cat=req("/backend/v1/catalogo-editorial");assert cat["versao"]=="v2_palavras"
      items={s["codigo"]:s for s in cat["servicos"]};assert len(items)==12
      assert all(set(s)<= {"codigo","nome","unidade","tipo","min","max","fonte","dataReferencia"} for s in items.values())
      assert items["parecer_acima_120k"]["max"] is None and items["parecer_acima_120k"]["min"]==80000
      assert items["taxa_isbn_cbl"]["min"]==2860 and items["taxa_ficha_cbl"]["min"]==6860
      req(coll("tabela_precos"),token=author,expected=(403,404))
      # old quote validated before cutover remains exactly payable after activation.
      assert req(coll("apo_orcamentos")+"/"+qid,token=author)["proposta"]==oldquote["proposta"]
      action(req,old,author,"aceitar",orcamento=qid,revisao=2,confirmado=True)
      orders=req(coll("pedidos"),token=admin)["items"];assert sum(o["preco_centavos"] for o in orders)==oldplan["minimo"]
      new,newfile=work(req,admin,aid,"Nova",12345)
      req(coll("metricas_obra"),"POST",{"obra_id":new,"arquivo_id":newfile,"palavras":12345,"caracteres_com_espacos":74070,"versao_contagem":"palavras_v2"},admin)
      ctx=action(req,new,author,"contexto");assert ctx["contexto"]["metodologia"]=="v2_palavras"
      private={s["codigo"]:s for s in ctx["catalogo"]}
      for code,s in items.items():
        if s["tipo"]=="referencia_externa":assert code not in private
        else:assert (private[code]["min"],private[code]["max"],private[code]["unidade"])==(s["min"],s["max"],s["unidade"])
      arg={"palavras":1,"caracteres":1,"paginas":160,"exemplares":0,"servicos":["preparacao_nivel_2","ebook_epub"]}
      pl=action(req,new,author,"simular",**arg)["plano"]
      assert pl["palavras"]==12345 and pl["versao"]=="v2_palavras" and pl["minimo"]==58208
      assert action(req,new,author,"simular",**{**arg,"servicos":["parecer","preparacao_nivel_1","diagramacao","capa"]})["plano"]["abatimentoPendente"]
      q=action(req,new,author,"solicitar",**arg)["id"]
      validar(req,new,editor,pl,q,expected=(400,),wrong=True)
      validar(req,new,editor,pl,q)
      action(req,new,author,"aceitar",orcamento=q,revisao=2,confirmado=True)
      allitems=req(coll("pedido_itens"),token=admin)["items"];n=next(i for i in allitems if i.get("versao_calculo")=="v2_palavras" and i["servico_codigo"]=="preparacao_nivel_2")
      assert (n["quantidade"],n["base_quantidade"],n["taxa_base_centavos"],n["subtotal_centavos"])==(12345,1000,3500,43208)
      new2,_=work(req,admin,aid,"Pacote pendente",35000)
      packarg={"palavras":35000,"caracteres":210000,"paginas":160,"exemplares":0,"servicos":["parecer","preparacao_nivel_1","diagramacao","capa"]}
      pack=action(req,new2,author,"simular",**packarg)["plano"];assert pack["abatimentoPendente"]
      q2=action(req,new2,author,"solicitar",**packarg)["id"];validar(req,new2,editor,pack,q2,expected=(409,))
    # down deliberately blocked; no destructive undo, compare isolated pre-cutover copy.
    before_down=read(db,"SELECT file,applied FROM _migrations ORDER BY file")
    result=subprocess.run(args+["migrate","down","1"],env=ENV,capture_output=True,text=True,input="y\n",timeout=20)
    assert "Rollback destrutivo bloqueado" in result.stdout+result.stderr and read(db,"SELECT file,applied FROM _migrations ORDER BY file")==before_down
    assert read(backup/"data.db","SELECT file,applied FROM _migrations ORDER BY file")==history
    assert read(backup/"data.db","SELECT id,estimativa,proposta,estado,revisao FROM apo_orcamentos")==oldrows
    assert (data/"storage"/"sentinela.txt").read_bytes()==(backup/"storage"/"sentinela.txt").read_bytes()
    # Test intentional overlapping price in another synthetic copy: parser fails
    # without partial schema or history changes. Never mutate real environments.
    bad=d/"fixture-overlap";shutil.copytree(backup,bad);bad_db=bad/"data.db"
    conn=sqlite3.connect(bad_db)
    cols=[r[1] for r in conn.execute("PRAGMA table_info(tabela_precos)") if r[1]!="id"]
    cs=",".join('"'+n+'"' for n in cols)
    conn.execute("INSERT INTO tabela_precos (id,"+cs+") SELECT 'syntheticdup001',"+cs+" FROM tabela_precos WHERE servico_codigo='preparacao_nivel_2' LIMIT 1")
    conn.commit();conn.close()
    snap=lambda d: (read(d,"SELECT file,applied FROM _migrations ORDER BY file"),read(d,"SELECT * FROM _collections ORDER BY id"),read(d,"SELECT * FROM tabela_precos ORDER BY id"))
    before=snap(bad_db)
    r=subprocess.run([str(PB),"--dir="+str(bad),"--migrationsDir="+str(migrations),"--hooksDir="+str(hooks),"migrate","up"],env=ENV,capture_output=True,text=True)
    assert "Vigência ambígua/futura" in r.stdout+r.stderr and snap(bad_db)==before
    print("PASS V9: sobreposição de vigência sintética recusa migração sem alteração parcial.")
    print("PASS V9: catálogo público/privado concordante; histórico de preços, proposta v1/abatimento, taxa proporcional v2, CBL só referência, pacote pendente bloqueado e rollback destrutivo recusado.")
def lexical(tmp):
    # Separate synthetic migration exercises the literal production JSVM function.
    d=Path(tmp);m=d/"migrations";m.mkdir()
    src=(ROOT/"pocketbase/hooks/apo_orcamentos.js").read_text()
    f=re.search(r"  function contarPalavrasV2\(texto\) \{[\s\S]*?\n  \}",src).group()
    samples=[["a—b",2],["guarda-chuva d’água 12.500 e 7,5",5],["abc/def",2],["é e\u0301",2],["𠮷 東京",2],["123.45abc",2],["— ♥",0],["soft\u00adhyphen",1]]
    (m/"0001_lexical.js").write_text("migrate((app)=>{\n"+f+"\nfor(const [t,n] of "+json.dumps(samples,ensure_ascii=False)+"){if(contarPalavrasV2(t)!==n)throw new Error('lexical '+t)}if(contarPalavrasV2('palavra '.repeat(35000))!==35000)throw new Error('35k');console.log('LEXICAL_V9_OK');\n})")
    r=subprocess.run([str(PB),"--dir="+str(d/"data"),"--migrationsDir="+str(m),"migrate","up"],env=ENV,capture_output=True,text=True)
    assert "LEXICAL_V9_OK" in r.stdout+r.stderr,(r.stdout,r.stderr)
    print("PASS V9: contador JSVM Unicode, compostos, diacríticos, travessão, decimal e 35 mil palavras.")
if __name__=="__main__":
    with tempfile.TemporaryDirectory(prefix="livr-v9-lexical-") as d:lexical(d)
    with tempfile.TemporaryDirectory(prefix="livr-v9-fixture-") as d:run(d)

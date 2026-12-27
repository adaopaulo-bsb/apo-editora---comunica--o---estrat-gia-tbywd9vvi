"""Ensaio exclusivamente sintético: migrações históricas presentes no código mas não no registro.

Usa apenas diretórios temporários próprios e o executável PocketBase de teste.
Não lê, restaura, consulta nem altera banco, storage ou configuração do Skip.
Não é script de implantação; demonstra a diferença entre uma pasta completa
e uma seleção isolada, sem editar arquivos históricos ou registros de histórico.
"""
import hashlib
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PB = Path(os.environ["APO_POCKETBASE_BIN"]).resolve()
MIG = ROOT / "pocketbase/migrations"
HISTORICA = "0034a_0035_apo_audiolivros.js"
CANONICAS = ("0035_apo_audiolivros.js", "0036_apo_audio_seguranca.js")
COMERCIAL = "0037_apo_orcamento_comercial.js"
ENV = {"PATH": os.environ.get("PATH", ""), "HOME": ""}


def aplicar(data, migrations, hooks):
    return subprocess.run(
        [str(PB), "--dir=" + str(data), "--migrationsDir=" + str(migrations),
         "--hooksDir=" + str(hooks), "migrate", "up"],
        env=ENV, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        timeout=30,
    )


def estado(data):
    # Leitura exclusivamente do banco recém-gerado dentro de temp próprio;
    # nunca abrir um caminho de banco vindo do ambiente ou de terceiros.
    with sqlite3.connect((data / "data.db").as_uri() + "?mode=ro", uri=True) as db:
        historico = dict(db.execute("SELECT file, applied FROM _migrations"))
        colecoes = {
            row[1]: row
            for row in db.execute(
                """SELECT id, name, fields, indexes, listRule, viewRule, createRule,
                          updateRule, deleteRule
                   FROM _collections ORDER BY name"""
            )
        }
        precos = list(db.execute("SELECT * FROM tabela_precos ORDER BY id"))
        servicos = list(db.execute("SELECT * FROM servicos ORDER BY id"))
        return historico, colecoes, precos, servicos


with tempfile.TemporaryDirectory(prefix="apo-migracao-seletiva-fixture-") as tmp:
    base = Path(tmp)
    inicial = base / "canonicas"
    completa = base / "pasta-completa"
    isolada = base / "somente-0037"
    hooks = base / "sem-hooks"
    data = base / "data-sintetico"
    for p in (inicial, completa, isolada, hooks):
        p.mkdir()
    shutil.copy(ROOT / "tests/fixtures/0001_apo_orcamento_fixture.js", inicial)
    for nome in CANONICAS:
        shutil.copy(MIG / nome, inicial)
    r = aplicar(data, inicial, hooks)
    assert r.returncode == 0, r.stdout[-2000:]
    hist0, cols0, precos0, servicos0 = estado(data)
    assert all(n in hist0 for n in CANONICAS)
    assert HISTORICA not in hist0 and COMERCIAL not in hist0
    assert "apo_orcamentos" not in cols0
    assert {"apo_audio_roteiros", "apo_audio_entregas"} <= cols0.keys()

    # Um arquivo sintético, sem semântica de storage real, demonstra que
    # a operação de schema não precisa remover dados nem arquivos existentes.
    sentinela = data / "fixture-preservacao.txt"
    sentinela.write_bytes(b"APO fixture exclusivamente sintetica\n")
    hash0 = hashlib.sha256(sentinela.read_bytes()).hexdigest()
    for nome in (HISTORICA, *CANONICAS, COMERCIAL):
        shutil.copy(MIG / nome, completa)
    shutil.copy(MIG / COMERCIAL, isolada)

    r = aplicar(data, completa, hooks)
    assert HISTORICA in r.stdout, r.stdout[-2000:]
    hist1, cols1, precos1, servicos1 = estado(data)
    assert (hist1, cols1, precos1, servicos1) == (hist0, cols0, precos0, servicos0)
    assert COMERCIAL not in hist1 and HISTORICA not in hist1
    print("PASS: pasta completa bloqueada pela histórica não registrada; schema, histórico e preços preservados.")

    # A CLI stock do PocketBase permite escolher o diretório de migrações.
    # Não se supõe que o Skip gerenciado exponha esta configuração.
    r = aplicar(data, isolada, hooks)
    assert r.returncode == 0 and COMERCIAL in r.stdout, r.stdout[-2000:]
    hist2, cols2, precos2, servicos2 = estado(data)
    assert set(hist2) - set(hist0) == {COMERCIAL}
    assert {k: hist2[k] for k in hist0} == hist0
    assert set(cols2) - set(cols0) == {"apo_orcamentos"}
    assert {k: cols2[k] for k in cols0} == cols0
    assert precos2 == precos0
    assert all(row in servicos2 for row in servicos0)
    assert hashlib.sha256(sentinela.read_bytes()).hexdigest() == hash0
    print("PASS: 0037 isolada aplicada à fixture, histórico anterior intacto, somente coleção comercial criada e preços preservados.")

    # Mesmo depois de 0037, uma inicialização futura com a pasta completa
    # voltaria a considerar a antiga 0034a. Seleção pontual não resolve a
    # configuração permanente de um ambiente gerenciado.
    r = aplicar(data, completa, hooks)
    assert HISTORICA in r.stdout
    assert estado(data) == (hist2, cols2, precos2, servicos2)
    print("PASS: pasta completa continua bloqueada após 0037; exige exclusão persistente no mecanismo oficial.")

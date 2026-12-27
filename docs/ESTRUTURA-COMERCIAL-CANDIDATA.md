# Estrutura comercial pós-interface — candidata isolada de 27/12/2026

## Escopo e isolamento

A partir da main pós-publicação da interface v0.0.229 (commit `ad4303a99accd39adcfd5aee2fcef9fa4a6e35d4`, merge de `16003d8`), portar seletivamente apenas o delta da PR66 (estrutura do orçamento comercial experimentada em Homologação). A interface publicada, recursos de acessibilidade, rotas públicas e consentimento do manuscrito foram preservados. As PR65/66/67 ficam como histórico de revisão: a candidata nova é a que se deve avaliar; não mesclar predecessoras isoladamente.
Não copiar a árvore HML, o banco, configurações, credenciais, rotina de teste
nativa, e-mail de captura HML, nem forçar o modo de IA simulado em produção.
O Preview do projeto original usa o banco de produção. Não sincronizar,
mesclar em main, aplicar migrações ou publicar sem autorização e backup
integral recuperável do banco e dos arquivos. Esta candidata é de código.

- Orçamento da obra: selecionar serviços, estimar sobre catálogo vigente,
  validar pela equipe, aceitar/recusar/pedir ajustes; pedidos somente no
  aceite transacional. O fluxo existente de registro manual foi preservado,
  inicialmente em estado orçado, e exige valor total positivo.
- Nenhum pagamento, cobrança, comunicação por e-mail ou geração de áudio
  foi acrescentado. Avisos do novo fluxo são internos. A geração local de
  briefing para audiolivros (PR 65) permanece independente, sem preço
  comercial nem dependência do Raio-X.
- Migração 0037: coleção nova de propostas, índices, regras de titularidade
  e conta verificada; se faltarem, serviços de ilustração, EPUB e audiolivro
  são adicionados sob cotação. **Não altera os preços/tabelas existentes.**
  O cálculo lê faixas vigentes no servidor. Desconto somente no pacote
  editorial completo conforme política anterior. Níveis N1/N2/N3 são
  alternativas. A página pública continua com valores publicados existentes;
  conferir a coerência entre esses textos e a tabela efetivamente vigente antes
  de publicar. Caso haja divergência, escolher correção editorial em etapa
  separada; não reconciliar tabelas automaticamente.
- Correção da cota de Raio-X: o campo autor estava na obra, não em raio_x.
  Contabiliza análises pelo titular atual (autor_id, com reserva legado via
  autores.usuario), e jobs em aberto de obras ainda sem resultado; evita
  duplicação da mesma obra inclusive depois de salvar v1. Decisão e inserção
  acontecem em uma transação; falha de consulta não libera o job. Vínculo
  com o arquivo recebido; nova consulta autenticada de cota e situação da
  obra não expõe outros autores. O upload fica preservado se a cota se esgotar.
- Extração integral: TXT lido do storage com encerramento de recursos;
  DOCX/PDF via conversor nativo existente, aceitando retorno string/markdown.
  Métricas de palavras, caracteres e laudas são vinculadas ao manuscrito
  atual; não se guarda texto na coleção de métricas. O trecho analisado pela
  IA permanece limitado pela configuração preexistente. Fronteiras do parecer
  harmonizadas com o texto aprovado na migração 0034 (até 60 mil, até 120 mil,
  acima de 120 mil). Nenhuma alteração do preço aprovado. Quando a extração
  falha, não cria extensão fictícia; a equipe confere a medida informada.
- O texto de autorização de envio esclarece que um trecho poderá passar por
  serviços de IA; não afirma retenção, compartilhamento ou política de
  privacidade que não tenham sido confirmados.

## Histórico de migração e condição de implantação

A conferência de produção após a publicação da interface registrou 25
coleções e 36 migrações, com contagens preservadas. O histórico inclui
as migrações canônicas 0035 e 0036; o arquivo
`pocketbase/migrations/0034a_0035_apo_audiolivros.js` existe no código, mas
não consta como aplicado no histórico real (conferência feita na etapa de
publicação da interface). O blob `aff5b03eab4e49d5908b2ca9d188c7a2a9a244b4`
permanece idêntico. Esse arquivo histórico não é um no-op nem é idempotente:
cria incondicionalmente duas coleções existentes e bloqueia rollback
destrutivo. Não reaplicar, remover, renumerar ou registrar artificialmente
como executado. A mera existência de 0035/0036 no histórico não garante que
um sincronizador não tente executar 0034a ainda não registrado. Antes de
qualquer implantação comercial, exigir um procedimento documentado e seguro
para sincronizar exclusivamente a nova migração aditiva 0037 sem reexecutar
0034a, e verificar backup recuperável do banco e arquivos e plano de
restauração; se não houver esse caminho, não sincronizar/publicar. Nenhuma
migração foi executada em produção nesta preparação.

O teste Node legado de áudio exige a ausência do arquivo histórico; 12/13
passaram na revisão anterior, com falha preexistente (arquivo idêntico à
main). A fixture real isolada de áudio passou migrações canônicas,
permissões, deduplicação e arquivo protegido. Não mascarar a falha antiga
nem excluir o arquivo para fazê-la desaparecer. Não alterar preço do
catálogo, cobranças, automações nem banco por esta entrega.

## Evidências e limites

- Testes unitários do motor usam valores de referência e documentos fictícios:
  11 cenários (fronteiras, níveis, cotação, abatimento, manipulação de preço,
  extração integral TXT/DOCX/PDF, falha de conversão).
- PocketBase 0.26.6 temporário, apenas fixture sintética: autor/editor/outro
  autor, revisão/aceite, permissões, duplicatas, pedidos, avisos internos,
  upload TXT real, cota e vinculação ao arquivo (titular novo e legado).
- Lint, TypeScript, regressões da PR65 e build com backend loopback; CI
  no branch repete esses testes e a auditoria Chromium/axe com interceptação
  local (sem submissão externa).
- A conversão nativa DOCX/PDF do Skip foi observada anteriormente em HML via
  backend; não constitui prova do seletor de arquivos no navegador, OCR,
  medição idêntica entre formatos nem de funcionamento em produção. Não
  normalizar espaços/quebras para fins comerciais sem política editorial
  definida: variações do extrator permanecem estimativas a conferir.
- A fixture local não representa o schema completo nem as extensões do Skip.
  Conferir numeração e schema real da migração 0037, tratamento do histórico 0034a, backup integral e
  restauração antes de integração. Não executar migrations de teste no
  painel original. Teste com usuários/tecnologia assistiva é necessário
  para afirmar conformidade, mas não impede construir a estrutura.
- Biblioteca, preços comerciais de novos audiolivros, checkout, pagamentos,
  novos títulos, revisão artística, domínio/marca e publicação estão fora
  deste branch e ficam para a sequência definida pelo responsável.

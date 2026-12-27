# Estrutura comercial — candidata de integração de 27/12/2026

## Escopo e isolamento

A partir da revisão de acessibilidade PR 65 (f463dd2), portar seletivamente a
estrutura do orçamento comercial experimentada na Homologação (PRs 1–8).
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
  Conferir numeração e schema real da migração 0037, backup integral e
  restauração antes de integração. Não executar migrations de teste no
  painel original. Teste com usuários/tecnologia assistiva é necessário
  para afirmar conformidade, mas não impede construir a estrutura.
- Biblioteca, preços comerciais de novos audiolivros, checkout, pagamentos,
  novos títulos, revisão artística, domínio/marca e publicação estão fora
  deste branch e ficam para a sequência definida pelo responsável.

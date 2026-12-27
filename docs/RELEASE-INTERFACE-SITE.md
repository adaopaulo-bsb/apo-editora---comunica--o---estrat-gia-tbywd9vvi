# Candidata A — interface do site (sem migração)

27/12/2026, revisão em branch isolada `release/interface-site`. Alternativa à integração estrutural mais ampla para que a interface fique pronta sem depender da validação integral do fluxo comercial do Raio-X ao orçamento, da revisão artística nem da biblioteca. **Não é autorização de publicação.**

## Escopo

- Candidata herda os ajustes de navegação, formulários, contraste, foco, redução de movimento, rota de acessibilidade e contato editorial, orçamento de audiolivro independente **sem preço, envio automático ou cobrança**.
- Mantém integrações de backend preexistentes sem alteração. Não implanta o novo motor comercial, processamento integral e respectivas migrações da candidata completa (PR67).
- Copia somente a informação factual do consentimento do manuscrito da PR67: o envio não publica a obra e um trecho poderá ser processado com serviços de IA. Não modifica operação, validação, limite, base legal, autorização ou dados.
- A documentação de privacidade e termos permanece inventário interno para confirmação editorial/jurídica; a página de acessibilidade não atesta conformidade integral e não é certificação.

## Proteção da implantação

- Base comparada: main `41dc0642e5533c2ba81bf384856a58496fd80765`; candidata de interface pública `7edf90648fec7142fe6708a3d4a299051ffac34d`. O diff da candidata deve conter somente código de interface, testes, docs e CI. Nenhuma alteração em `pocketbase/`, `.env`, `.skip.config.json`, package/lock ou configurações de produção.
- O arquivo histórico `pocketbase/migrations/0034a_0035_apo_audiolivros.js` já está no repositório principal e na candidata, idêntico (blob `aff5b03eab4e49d5908b2ca9d188c7a2a9a244b4`). **Não editá-lo nem reaplicá-lo.** A candidata não contém migrações novas. A sincronização externa não deve reinserir, mover ou reexecutar arquivos históricos. Se o provedor acusar qualquer mudança de esquema ou migração durante a publicação, parar e investigar antes de executar.
- O suporte confirmou existência de cópias diárias com retenção de sete dias, mas não confirmou cobertura integral dos arquivos do storage nem ponto recuperável no momento. Não presumir recuperação completa; não restaurar, editar ou exportar dados reais.
- Antes de qualquer ação em produção: Adão precisa aprovar explicitamente o merge/sync/publicação e estar ciente da limitação de backup. Conferir SHA e diff da candidata, estado do projeto e versão publicada; não copiar banco, configurações ou segredos da homologação; manter preservados manuscritos, áudios, usuários e históricos.
- Após autorização, a sincronização deverá ser controlada e conferida novamente com comparação de código e esquema, sem testes de escrita no banco original. Se a sincronização introduzir mudanças não autorizadas, interromper antes de publicar.
- Validar as rotas pela interface e a configuração do backend efetivamente usada na implantação. Testes automáticos isolados com fixtures não equivalem a leitores de tela reais ou auditoria jurídica.
- Biblioteca, player público, cobrança, novos títulos, patrocínios e migração de marca ficam fora desta candidata.

## Testes

Usar a CI de acessibilidade e ambiente local com URL de backend loopback e fixtures. Nenhuma requisição é encaminhada aos serviços externos durante auditoria. A verificação estática da frase também impede reintroduzir a alegação falsa de acesso exclusivo ao texto.

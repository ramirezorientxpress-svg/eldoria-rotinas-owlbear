# Eldória — Rotinas de NPCs 0.2.0

## Atualização
O pacote é independente da interface v0.1.2. Todos os arquivos têm nomes novos; não altere nem exclua os arquivos antigos. Extraia o ZIP e envie os arquivos diretamente à raiz do repositório GitHub `ramirezorientxpress-svg/eldoria-rotinas-owlbear`. Aguarde o GitHub Pages publicar. Instale **uma nova extensão** pelo manifesto:

https://ramirezorientxpress-svg.github.io/eldoria-rotinas-owlbear/manifest-v020.json

Na edição da sala Eldória, desative a antiga extensão Rotinas de NPCs v0.1.2 (não remova seus arquivos) e ative somente a v0.2.0. Mantenha OwlClock, Tokens Persistentes e Fumaça e Espectro ativados. Não execute as duas extensões de rotinas simultaneamente.

## Migração e teste da Catalia
1. Abra a cena do térreo da taverna com o token antigo.
2. Abra a extensão 0.2.0 e toque em **Importar Catalia da versão 0.1**. O token e as posições balcão, cozinha e salão são reutilizados; a configuração antiga não é alterada.
3. O relógio é lido diretamente do mesmo campo calibrado e confirmado no teste real anterior (OwlClock 1.1.1, formato HH:MM).
4. Abra a cena do depósito. Registre o nome da cena; coloque uma nova representação do token da Catalia na camada Caracteres; selecione Catalia no painel; Liste personagens no mapa; selecione o token; Confirmar token. Mova-o para o local apropriado, abra o painel e selecione Depósito; salve a posição.
5. Repita na Praça Central (compras). Na residência que o mestre escolher, registre a posição da convivência e a posição do quarto. Use o mesmo token daquela cena, sem criar duplicatas na mesma cena.
6. Para cada local, use o campo de seleção em Locais do NPC. As posições serão marcadas como cadastradas. Para ver um token escondido, estando em Modo configuração toque Mostrar token para configurar.
7. Quando nenhum local exigido estiver pendente, toque Ativar rotina. Teste 06:00, 08:00, 10:30, 11:30, 13:00, 16:00, 18:00 e 23:00, alternando cenas de propósito. Em cada horário a Catalia deve ser visível aos jogadores apenas na cena prevista.
8. Para interromper durante uma missão, use Manter no local atual (fixa o local programado, não o ponto exato onde foi movido manualmente) ou Ausência temporária. Ativar rotina retoma a agenda. Modo configuração suspende alterações automáticas e deixa os tokens como estão, permitindo editar.

## Outras NPCs
Cadastrar nome, adicionar locais, registrar cenas e vincular apenas um token da camada Caracteres por NPC por cena. Cadastre posições, ajuste horários e salve o formulário. Cada horário inicia um período até o próximo; o último pode atravessar meia-noite. Ausente é permitido. Ativação exige que todos os locais usados no horário estejam cadastrados. Limite desta implementação: 48 locais e 48 períodos por NPC. A quantidade total depende dos limites de armazenamento de metadados do Owlbear da sala; não foi medida em escala de cidade.

## Segurança e limites
A extensão modifica posição e visibilidade apenas de tokens registrados na cena atual. Dados, ficha e imagem são preservados. A representação existe nas demais cenas, mas a aplicação da rotina ocorre quando o mestre abre uma cena ou quando o relógio muda na cena aberta. Não há simulação offline, teletransporte real entre cenas não carregadas, navegação física por corredores, mudança automática da cena dos jogadores ou garantia de atualização antes do primeiro quadro renderizado. Um token oculto pode continuar visível ao mestre. Registre uma identidade única para cada cena; se duplicar uma cena já configurada, não use ambas com a mesma configuração. Não vincule a mesma representação a dois NPCs. O modo configuração preserva a visibilidade anterior; só volte a mostrar o token pelo botão explícito. Não execute as duas versões ao mesmo tempo.

A migração da v0.1 lê os metadados antigos sem reescrevê-los. Os metadados v0.2 são separados; agendas, locais e vínculos da versão antiga continuam preservados. Para voltar à antiga, desative v0.2, reative v0.1.2 e reaplique o horário lá. Não delete o repositório.

Testes de lógica e integração simulada: `node test-v020.mjs` (19 testes). A interface foi exercitada com DOM e SDK simulados, não em uma sala real nesta versão. O navegador local não estava disponível para validação visual. A versão precisa ser validada no Owlbear antes de uso em toda Eboill.

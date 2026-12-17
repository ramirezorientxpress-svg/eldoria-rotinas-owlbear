# Eldória — Rotinas de NPCs (0.1.0)
Protótipo para Owlbear Rodeo, com SDK 3.1.0. Controle da rotina da Catalia Cobronia **somente na cena cadastrada**.

## Publicação
1. Crie um repositório GitHub público vazio chamado `eldoria-rotinas-owlbear`.
2. Extraia o ZIP e envie os arquivos da raiz ao repositório (inclusive `.nojekyll`, se disponível).
3. Em Settings → Pages, escolha Deploy from a branch, branch main, pasta /(root), Save.
4. Aguarde aparecer o endereço publicado. O manifesto estará em `https://SEU-USUARIO.github.io/eldoria-rotinas-owlbear/manifest.json`.
5. Abra esse endereço para confirmar que o JSON é carregado. No Owlbear, abra Extensões → + → adicione a URL do manifesto. Ative a extensão na sala.
6. Caso o Owlbear não resolva os caminhos relativos do manifesto, edite os quatro campos de URL em manifest.json para os endereços HTTPS completos da sua publicação (icon, action.icon, action.popover, background_url).

Não publique mapa, token ou dados de campanha no GitHub; esta pasta contém apenas o programa. Os dados de configuração ficam nos metadados da sala/cena do Owlbear. O SDK é carregado de esm.sh, com versão fixada.

## Primeiro teste (recomendamos duplicar a cena da taverna)
1. No OwlClock, ajuste para 08:00. Abra Rotinas de NPCs → Calibrar OwlClock → Registrar A. 
2. Ajuste para 09:07, abra Rotinas → Registrar B. Escolha o campo identificado como pertencente ao OwlClock e clique em Vincular. Confira se o relógio acompanha novas mudanças. Se não houver um campo compatível, não habilite a automação; use o teste manual e informe o resultado.
3. Selecione exclusivamente Catalia (camada Caracteres). Abra a extensão e clique Vincular token selecionado.
4. Com a automação pausada, posicione Catalia atrás do balcão, abra Rotinas e clique Balcão. Faça o mesmo na cozinha e no salão. Os três botões devem mostrar ✓.
5. Use o modo manual enquanto pausado para testar 06:00 (cozinha), 08:00 (balcão), 13:00 (salão), 16:00 (ausente). O modo manual não muda o OwlClock.
6. Depois de validar, clique Ativar rotina. Teste novamente pelo próprio OwlClock, com a extensão fechada. Se necessário, use Aplicar horário atual.
7. Para interromper e trazer Catalia de volta, use Pausar e tornar token visível. A pausa simples deixa o token como está.

## Escopo
- 05:00–07:00: cozinha; 07:00–10:00: balcão; 10:00–12:00: gestão/compras; 12:00–15:00: salão; 15:00–17:00: família/descanso; 17:00–22:00: balcão; 22:00–05:00: descanso.
- Períodos fora do térreo ocultam o token aos jogadores; não transferem para outras cenas. O mestre pode continuar vendo o token oculto.
- A entrega excepcional às 03:30 permanece manual.
- O token não é deletado; sua ficha, imagem e atributos são preservados. Não são criados tokens adicionais.
- Não há movimento contínuo pelo mapa, apenas reposicionamento quando muda o período. A automação roda enquanto o mestre está conectado à cena; não simula o mundo offline.
- Apenas uma NPC por cena nesta versão. O teste manual deve ser executado com automação pausada.
- O formato de armazenamento do OwlClock não foi confirmado diretamente; a calibração identifica campos candidatos comparando dois horários. A integração real ainda precisa ser verificada na sala.
- Testes locais: `node test.mjs`. Não substituem a validação em uma sala Owlbear real.

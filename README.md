# SUR Giveaway

## Importação por imagens (fluxo principal)

Não exige nenhuma credencial. Selecione de 1 a 5 prints PNG/JPG/WebP de até 10 MB cada, clique em **Ler @usuários das imagens**, revise os nomes e confirme a lista. Duplicados entre imagens são unidos: cada username tem uma chance. Blacklist e exclusão do organizador continuam disponíveis.

O OCR roda localmente no navegador com Tesseract.js; imagens e textos não são enviados a APIs nem persistidos. Worker, WASM e modelo de idioma são servidos pelo próprio app, preparados automaticamente por `predev`/`prebuild`. A instalação requer baixar os pacotes npm; a leitura não depende de CDN externo. O modelo eng lê os caracteres de usernames, não interpreta quem é autor ou pessoa marcada. Detectamos @ explícitos; nomes sem @, erros de leitura, marcações e textos pequenos precisam ser conferidos manualmente. O texto bruto e as miniaturas estão disponíveis para revisão. Há cancelamento e limite de 3 minutos por lote.

No fluxo de imagens, não reconstruímos comentários nem contagens: a exportação identifica `source: images`, arquivos e a lista revisada. Alterar imagens/nomes invalida a confirmação anterior. Durante resultado, tudo fica bloqueado. A escolha editorial continua em **Configurações avançadas → Curadoria / Simulação**, identificada na tela e nas exportações; a função randomDraw permanece independente.

A integração Meta abaixo continua opcional na aba **Link do Instagram (API)**.

Ferramenta interna do Sempre Um Rock (@sempreumrock) para importar comentários de posts/reels próprios, aplicar regras e sortear vencedores e suplentes. Interface escura, responsiva, com curadoria explicitamente separada do sorteio.

## Stack e execução

Next.js 16.3.7 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react, Vitest e Playwright. Node.js 22.13+ recomendado. Sem banco e sem backend separado.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Abra http://localhost:3000. A interface funciona sem credenciais; importar um post exige a configuração Meta abaixo. Não há dados fictícios no fluxo de produção.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

Testes de navegador: instale Google Chrome e execute `npm run test:e2e`. O Playwright inicia o servidor local automaticamente. Os testes interceptam a API com fixtures: não consultam nem alteram a conta real. `npm run format` formata o código.

## Arquitetura

```text
app/
  page.tsx, layout.tsx, globals.css
  api/instagram/post/route.ts  # única API da aplicação
components/
  GiveawayApp.tsx             # estado em memória e fluxo
  PostImporter.tsx            # URL, carregamento, resumo do post
  ParticipantTable.tsx        # busca, paginação local, comentários por autor
  GiveawayRules.tsx           # filtros e blacklist
  DrawPanel.tsx               # animação, resultados, controles de curadoria
  useLocalSettings.ts         # preferências locais validadas
lib/
  instagram/
    credentials.ts            # server-only, valida configuração
    client.ts                 # transporte, timeout, erros, paginação
    media.ts                  # procura shortcode nas mídias da conta
    comments.ts               # comentários e respostas paginados
    errors.ts, types.ts, url.ts
  giveaway/
    types.ts, normalize.ts, eligibility.ts
    draw.ts                   # randomDraw + Web Crypto
    curation.ts               # seleção manual, sem chamar randomDraw
    export.ts                 # texto e JSON com tipo do resultado
scripts/check-instagram.mjs    # diagnóstico seguro e descoberta do ID
 tests/                       # regras, segurança, integração simulada e E2E
```

A URL só é analisada; nunca é requisitada pelo backend. O cliente Meta fala exclusivamente com `graph.facebook.com`. O adaptador de mídias percorre `/{accountId}/media` até encontrar o shortcode em `permalink`; não assume que existe conversão pública de shortcode para media ID. O adaptador de comentários percorre `/{mediaId}/comments` e `/{commentId}/replies`. Respostas também participam das mesmas regras.

A paginação reconstrói URLs usando cursores, nunca segue cegamente `paging.next`. Cursor repetido/ausente ou falha de página aborta a importação inteira. Erros da Meta são convertidos para mensagens fixas; tokens e mensagens brutas não são retornados nem registrados.

## Integração Meta — login unificado

Validada em 15/12/2026 com a conta `sempreumrock`: perfil, publicações, comentários e respostas retornaram HTTP 200 na API v27.0. O cliente usa `graph.facebook.com`, compatível com o token gerado para este app pelo login unificado.

Configure no `.env.local` e na Vercel (Production):

| Variável | Valor |
| --- | --- |
| `META_ACCESS_TOKEN` | Secret: token gerado no painel da Meta para a conta Instagram |
| `INSTAGRAM_ACCOUNT_ID` | Config: ID numérico da conta Instagram |
| `META_API_VERSION` | Config: versão da API, validada com `v27.0` |

`META_APP_ID` e `META_APP_SECRET` não são usados nas consultas com o token emitido. Não use prefixos `NEXT_PUBLIC_` nem registre tokens em logs ou no Git.

No painel Meta, use o caso de uso de gerenciamento de mensagens e conteúdo do Instagram e a configuração de login unificado. Adicione a conta como Testador do Instagram e aceite o convite pelo site do Instagram, em Apps and websites → Tester invites. Gere o token na seção de tokens de acesso. O ID da conta aparece abaixo do username nessa seção.

Execute `npm run instagram:check` para verificar o perfil e o ID configurados, sem imprimir o token. O teste requer as três variáveis preenchidas. Faça novo deploy depois de alterar as variáveis na Vercel e importe um post da própria conta.

O app busca os comentários sob demanda; não usa webhooks nem callback de login. Não há renovação automática de token. Se o acesso for revogado ou o token invalidado, gere outro e atualize o ambiente.

## Regras e aleatoriedade

- Uma chance por usuário e uma chance por comentário são alternativas mutuamente exclusivas.
- Menções são usernames distintos, sem diferenciar maiúsculas/minúsculas. Repetir a mesma @menção não aumenta o mínimo. O parser não comprova que a conta marcada existe e não verifica seguidores/curtidas.
- Duplicados idênticos são removidos **por autor**, usando igualdade exata do texto. Espaços e caixa diferentes contam como textos diferentes. IDs repetidos pela paginação são sempre deduplicados.
- A blacklist ignora `@` inicial e caixa. Comentários do organizador podem ser excluídos; autores indisponíveis não são elegíveis.
- No modo comentário, a probabilidade de cada usuário é proporcional à quantidade de comentários válidos restantes. Depois de selecionado, o usuário sai do conjunto antes de escolher o próximo vencedor/suplente. O comentário exibido é escolhido uniformemente entre os comentários válidos daquele usuário.
- `crypto.getRandomValues()` com **rejection sampling** evita viés de módulo. Não utiliza `Math.random()`. Não há lista expandida de tickets em memória.
- A animação é decorativa e não muda a seleção. Post e regras ficam congelados até **Novo sorteio**.
- O JSON inclui modo, data, vencedores, suplentes, mídia, horário da importação, regras, blacklist e snapshot de participantes. Não inclui tokens. Esse arquivo contém dados dos participantes; guarde-o no espaço interno da equipe.
- A exportação é um registro local, não uma certificação externa imutável. Não há histórico persistente ou auditoria em servidor.

## Endpoint e erros

`POST /api/instagram/post`, com `Content-Type: application/json`:

```json
{ "url": "https://www.instagram.com/p/SHORTCODE/" }
```

Sucesso: `{ media, comments, importedAt }`. Erro: `{ error, code? }`, sem dados parciais. Há mensagens para URL inválida, configuração pendente, mídia ausente, token inválido/expirado, permissões, rate limit, indisponibilidade e paginação. Zero comentários é sucesso com lista vazia e aviso na tela.

A API de mídias próprias não permite distinguir com certeza “post de outra conta” de “removido/não acessível”. Por isso a mensagem explica essas possibilidades, sem fazer uma alegação falsa de propriedade. Não existe scraping ou fallback não oficial.

## Deploy na Vercel

1. Publique o repositório quando autorizado e importe o projeto na Vercel, preset **Next.js**, Node 22.x ou superior compatível.
2. Adicione as variáveis acima em **Settings → Environment Variables** nos ambientes necessários. Não envie `.env.local` ao repositório. Não compartilhe credenciais de produção com previews não confiáveis.
3. Execute build com `npm run build`. O build não precisa acessar a Meta. Após mudar variáveis, faça um novo deploy.
4. Como é uma ferramenta interna **sem autenticação própria**, configure proteção de acesso no deployment (Vercel Deployment Protection ou proxy autenticado da organização) cobrindo **produção, previews e `/api/*`** antes de disponibilizar. Confirme que uma janela anônima sem acesso não consegue chamar a API. A disponibilidade de cada recurso de proteção depende do plano da Vercel.
5. O Route Handler declara `maxDuration = 300`. Configure um plano/runtime que permita essa duração. O adaptador encerra em até 250 segundos e cada chamada em até 20 segundos; o navegador aguarda até 290 segundos. Limites menores do provedor também podem interromper a importação. Não há processamento em background.
6. Teste um post pequeno pela URL protegida. Proteção de origem no endpoint reduz requisições entre sites, mas **não substitui autenticação**. Não foi adicionada limitação distribuída por IP, pois não há armazenamento compartilhado; use controles da plataforma se necessário.

## Limitações e manutenção

A lista corresponde a todos os comentários e respostas que a API autorizada disponibilizar e cuja paginação terminar com sucesso. Comentários apagados, indisponíveis ou restritos podem não ser retornados. A Meta não fornece snapshot transacional: comentários podem entrar/sair durante a importação. A contagem da interface do Instagram pode divergir. Feche as participações antes de importar conforme as regras do evento.

A busca percorre mídias da conta, portanto posts antigos custam mais chamadas. Respostas são buscadas por comentário; publicações grandes podem atingir rate limit, duração ou limite de resposta/memória da hospedagem. Nesses casos a operação falha, sem autorizar sorteio sobre importação parcial; volumes muito grandes exigirão uma evolução explícita para jobs/armazenamento, fora desta entrega sem banco.

Nada de posts, comentários ou resultados é salvo no localStorage. Apenas blacklist, regras e número padrão de suplentes são persistidos. Recarregar a página perde os dados da sessão; exporte antes. Revogar o token interrompe futuras consultas.

Os testes cobrem URL, menções, duplicados, blacklist, chances, pesos, ausência de repetição, Web Crypto, rejection sampling, separação de curadoria, paginação, sanitização de erros, endpoint e fluxo de navegador. Credenciais e aprovação Meta são externas ao projeto; os testes simulados não comprovam permissões reais da conta.

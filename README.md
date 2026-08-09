# Vet System

[![CI](https://github.com/fellipuscampos/vet-system/actions/workflows/ci.yml/badge.svg)](https://github.com/fellipuscampos/vet-system/actions/workflows/ci.yml)

Gestão pra clínica veterinária popular de bairro.

Sistema construído a partir de uma especificação de produto (PRD) validada com pesquisa de mercado sobre as duas dores de clínica popular de bairro: fiado e comissão de vet rotativo.

## Licença

Repositório publicado como portfólio/estudo de código, não como projeto open-source. Uso restrito a fins didáticos e de avaliação, sem permissão pra uso comercial (rodar como produto/serviço, revender ou reaproveitar em projeto comercial próprio ou de terceiros), a menos que autorizado por escrito. Termos completos em [`LICENSE`](./LICENSE).

## Stack

| Camada | Tecnologia | Por quê |
|---|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript | Padrão de mercado pra SaaS, com Server Components/Actions e type-safety em código que lida com dinheiro e prontuário |
| UI | Tailwind CSS 4 | Padrão atual, sem lib de componentes pesada |
| ORM | Prisma 7 (driver adapter better-sqlite3) | Schema tipado, migrations versionadas |
| Banco | SQLite em dev, PostgreSQL em produção | Troca de provider + `DATABASE_URL`; nenhum tipo do schema é incompatível |
| Auth | Auth.js v5 (credentials + JWT) | Padrão de mercado; sessão carrega `clinicaId` pra multi-tenant |
| Validação | Zod | Todo input de formulário é validado no servidor |
| Testes | Vitest | Lógica de negócio pura testada isoladamente |

Dinheiro é sempre representado em centavos inteiros (`Int`), nunca em float. A conversão pra reais só acontece na borda, no input e na exibição.

## Rodar

```bash
npm install
npx prisma db push       # cria dev.db
npm run dev              # http://localhost:3000
```

Produção local: `npm run build && npm start`.

## Testes

`npm test` roda os testes unitários (Vitest) da lógica de negócio pura: geração de parcelas com soma exata, regra de bloqueio de fiado, cálculo de comissão, conversão monetária (incluindo formato BR com separador de milhar) e datas.

`npm run test:e2e` roda os testes end-to-end (Playwright, navegador real contra o build de produção), cobrindo cadastro e login, cadastros base, agendamento com encaixe, atendimento completo com fiado, baixa e estorno de parcela, recibo, comissão automática, pagamento em lote virando despesa, histórico clínico, edição de tutor/pet, remarcação de agendamento, venda avulsa com comissão, isolamento multi-tenant e rota protegida sem sessão.

## Arquitetura

- `prisma/schema.prisma`: multi-tenant por `clinicaId` em tudo. `ItemReceita` guarda o breakdown de itens de uma venda (consulta, vacina, produto); `Comissao.agendamentoId` é opcional pra cobrir comissão de venda avulsa.
- `src/lib/`: Prisma singleton, Auth.js e a lógica de negócio pura (`fiado.ts` cuida de geração de parcelas, regra de bloqueio e cálculo de comissão, sem I/O, 100% testável).
- `src/actions/`: Server Actions com validação Zod. Toda query é escopada por `clinicaId` da sessão, e operações compostas (concluir atendimento, venda avulsa) rodam em `$transaction`, sempre com update condicional ao status pra evitar duplicação em requisições concorrentes.
- `src/app/(painel)/`: páginas do painel, em Server Components; client component só onde precisa de interatividade (`linha-servico.tsx`, `linha-profissional.tsx` e `linha-agendamento.tsx` fazem edição inline em linha de tabela).
- `src/proxy.ts`: checagem otimista de cookie que redireciona cedo. A validação real de sessão acontece no layout do painel e em cada Server Action, via `requireClinicaId`.
- `src/app/(painel)/error.tsx`: error boundary amigável, sem stack trace pra usuário não-técnico.

## Funcionalidades

- Multi-tenant: cadastro e login por clínica, com dados totalmente isolados.
- Tutores e pets: ficha completa e editável, com mudança de status (ativo, óbito, perdido).
- Agenda: consultas, encaixe walk-in e remarcação sem precisar cancelar e recriar, com lembrete via WhatsApp (wa.me).
- Atendimento em tela única: prontuário com o conteúdo mínimo da Res. CFMV 1.653/2025, prescrições dinâmicas, múltiplos itens (consulta, vacina, produto, cada um podendo ou não gerar comissão), pagamento e comissão, tudo numa transação atômica.
- Venda avulsa de balcão: produto ou serviço sem consulta agendada (ração, banho e tosa), com fiado e comissão opcionais.
- Comissão automática: percentual sobre os itens comissionáveis, gerada ao concluir atendimento ou venda avulsa, com pagamento individual ou em lote virando despesa e relatório filtrável por período.
- Fiado: entrada mais parcelas mensais, baixa manual, estorno de baixa e bloqueio automático quando há parcela atrasada e saldo acima do limite configurável, com cobrança via link de WhatsApp.
- Financeiro mensal: receitas à vista e fiado, despesas e saldo.
- Impressão de prontuário e recibo de parcela paga.
- Lembrete de retorno e vacina: widget no dashboard com os próximos 14 dias e link de WhatsApp.

## Fora do MVP

Deixados de fora de propósito, por não bloquearem a validação do beta gratuito:

- Billing da clínica (o beta é gratuito; entra num marco futuro do plano).
- WhatsApp automático via API (os links de clique-pra-enviar resolvem sem custo).
- Assinatura digital ICP-Brasil, log de auditoria e retenção de 20 anos (exigência CFMV pro prontuário eletrônico oficial, necessária antes de cobrar de verdade, mas não pra validar o beta).
- Slug público, agendamento online, horário de funcionamento configurável, foto/anexos, pagamento parcial de parcela, CRMV obrigatório.
- NF-e, estoque, app nativo, integração com laboratório.

## Deploy

Caminho natural: Vercel com Postgres gerenciado (Neon ou Supabase). Troca-se `datasource.provider` pra `postgresql`, define-se `DATABASE_URL` e roda `prisma migrate deploy`. Gerar um `AUTH_SECRET` novo com `openssl rand -base64 32`.

## Backup do banco

Enquanto o banco for SQLite, `dev.db` é um arquivo único sem cópia automática, e clínicas beta reais já têm prontuário e dívida de fiado nele. `npm run backup` copia pra `backups/dev-<timestamp>.db`, mantendo só os últimos 20. Não é um substituto de verdade: antes de operar com clínica pagante, migrar pra Postgres gerenciado (seção Deploy) é a solução definitiva. Até lá, vale agendar `npm run backup` no Task Scheduler do Windows pra rodar diariamente.

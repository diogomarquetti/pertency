# Auditoria do código para o PAI

Data: 2026-11-16 · Branch auditada: `avaliacao-apoio-por-area` (árvore limpa) · Tarefa só de leitura: nenhum arquivo do app foi alterado; este é o único arquivo criado.

## Ressalvas sobre os insumos (leia primeiro)

0. **ATUALIZAÇÃO:** a análise (`~/Downloads/pertency-pai-analise.md`) chegou depois. A classificação item a item está no **Apêndice A** (fim do arquivo) e **prevalece** sobre os trechos abaixo marcados como "não verificável: arquivo ausente".
1. (Versão inicial) **`pertency-pai-analise.md` não existia** em `~/Downloads` nem em `/docs/pai/` (a pasta `docs/pai/` também não existia). Só recebi as 37 HUs (`Historia Usuario PAI.docx`), o blueprint (`pertency-pai-blueprint.html`, que cita L1, Borda 4, P.O 7, IA3 e P.O 22 mas só como rótulos) e o roteiro de auditoria.
   - **L1 a L8** estão verificados contra o código, seguindo a coluna "o que verificar" do roteiro. A classificação Confirmado/Incorreto/Parcial vale para a lacuna **como o roteiro a descreve**, não para o texto da análise.
   - Seção 2 (itens 1 a 8), Seção 4 (bordas 1 a 10), Seção 5.5 (tipos de pendência) e as 23 perguntas ao P.O **não podem ser classificadas item a item**. Entrego no lugar um banco de fatos por tema, que dá para cruzar com a análise no Claude.ai (seções 2, 4, 5 e 6). Se o arquivo for colocado em `docs/pai/`, a classificação item a item é uma etapa curta.
2. **Banco real não foi consultado.** Tudo vem de migrations, código e seeds do repositório. Estado dos dados de dev (quantos estudantes, quais vínculos) está marcado como "não verificável no código" quando depende do banco vivo.
3. O `docs/ARCHITECTURE.md` está **desatualizado** em vários pontos (ver seção 6). Usei migrations e código como fonte de verdade.

---

## 1. Resumo (o que muda na análise do Claude.ai)

1. **Ano letivo existe** (`anos_letivos`: `ano`, `status ativo|planejado|encerrado`), mas **não existe semestre, bimestre nem calendário** (zero ocorrências no código, migrations e docs). O PAI é semestral, então semestre é entidade nova (L3 confirmada).
2. **O vínculo escolar é anual**: `vinculos_escolares_anuais` tem `unique (estudante_id, ano_letivo_id)`. O HU-01 fala em "estudante + vínculo + ano + semestre"; o vínculo já resolve estudante + ano. Troca de turma no meio do ano **sobrescreve** `turma_id` do mesmo vínculo (só vai para auditoria): o PAI não consegue reconstruir "a turma do semestre" depois.
3. **Regente 1, Regente 2, Arte e Educação Física existem** como funções (`user_role`: `professor_regente`, `professor_regente_2`, `professor_arte`, `professor_educacao_fisica`), com os mesmos acessos. **Não há limite de professores por função na turma**: a única unicidade é `(usuario_id, turma_id)`. O HU-01 (CA-05, "não criar Regente 2 fictício") é viável, mas "quem é o Regente 1 da turma" **não é um dado**: é derivado da função do usuário vinculado, e pode haver 0, 1 ou vários.
4. **Pedagogo(a) não tem vínculo com turma nem com estudante.** Hoje só existe o Pedagogo(a) como função escolar (RLS enxerga a escola toda) e `escolas.coordenador_nome/fone/email` (texto livre). "Pedagogo(a) da identificação" precisa de decisão nova (L2 confirmada).
5. **Versionamento da Avaliação de Ingresso é reaproveitável como padrão** (versões encadeadas, trigger de imutabilidade, justificativa, auditoria), mas está **acoplado a `avaliacoes_ingresso`**: não é uma biblioteca genérica.
6. **RLS é por perfil, não por autoria nem por bloco.** Não existe nenhum caso de "cada professor edita só o que é dele" em tabela de professor. O único precedente é `avaliacao_contribuicoes` (autor = `profissional_complementar`, `profissional_id = auth.uid()`). Escrita por autoria no PAI é desenho novo (L6 confirmada).
7. **Histórico não é genérico**: uma tabela `*_auditoria` + trigger por módulo (8 pares), com campos escolhidos à mão. O painel "Histórico de alterações" do estudante junta 7 delas em uma consulta da aplicação. O PAI precisa da sua própria auditoria (HU-31).
8. **PDF**: `@react-pdf/renderer` em Server Action, `renderToBuffer` síncrono em memória, bucket privado `estudantes-documentos`, versão numerada em tabela só-insert. Funciona para o PAI, mas sem teste de PDF longo e sem limite de tamanho/tempo (HU-27).
9. **Nenhuma infraestrutura de IA** (sem SDK, sem variável de ambiente, sem Edge Function). As IA1..IAn do blueprint partem do zero, e a decisão LGPD (P.O 22) é pré-condição.
10. **Achado de segurança que o PAI herdaria**: `get_user_role()` e `get_escola_id()` ignoram `usuarios.status`; um usuário inativado só é barrado no login (`app/login/actions.ts:31`), e continua com RLS até o JWT expirar. Inativar professor **não** remove `usuario_turmas`.

---

## 2. Inventário (seção 1 do roteiro)

### 2.1 Tabelas e colunas relevantes

Fonte: `supabase/migrations/` (52 arquivos) e `lib/supabase/types.ts`.

| Entidade | Tabela | Colunas / fatos que importam ao PAI | Evidência |
|---|---|---|---|
| Escola | `escolas` | `id`, `nome_oficial`, `status`, `mantenedora_id`, `coordenador_nome/fone/email` (texto) | `20260826183829_remote_schema.sql`, `20260827104609_remote_schema.sql:53-57`, `20261029120100_escola_seleciona_mantenedora.sql` |
| Usuário | `usuarios` | `id` = `auth.users.id`, `escola_id`, `nome_completo`, `email`, `funcao user_role`, `status user_status`, `foto_url`, `area_atuacao` (+`_outro`), `senha_definida` | remote_schema:308, `20260929090000_usuarios_area_atuacao.sql`, `20260829150000_usuarios_senha_definida.sql` |
| Estudante | `estudantes` | `nome_completo`, `nome_social`, `situacao`, `data_nascimento` (not null), `foto_url`, dados pessoais, contatos | `20260916151628_estudantes.sql` |
| Dados escolares (fatos únicos) | `dados_escolares` | ingresso, forma/origem, encerramento. **Oferta, organização, turma, turno saíram daqui** | `20260916164745_dados_escolares.sql`, `20260918090000_estudante_onda2_vinculo_anual.sql` (drop columns), `20260930090000_dados_escolares_forma_origem.sql` |
| Vínculo escolar | `vinculos_escolares_anuais` | `estudante_id`, `ano_letivo_id`, `escola_id`, `oferta_atual_id`, `organizacao_atual_id`, `etapa_do_ciclo text`, `turno_id`, `turma_id`, `matricula_interna`, `data_matricula_efetiva`. **`unique (estudante_id, ano_letivo_id)`** | `20260918090000_estudante_onda2_vinculo_anual.sql:12-27` |
| Turma | `turmas` | `etapa_ciclo_id` (= organização), `turno_id`, `nome`, `status ativa|inativa|encerrada`, `oferta_id`, `oferta_sere`, `matriz_curricular_id`, `ano_letivo_id`, `capacidade`, `data_inicio`, `data_fim`, `ciclo smallint`, `etapas smallint[]`, `campos_experiencias`, `direitos_aprendizagem`, `areas_conhecimento`, `unidades_ocupacionais`, `eixos_funcionais`, `forma_funcionamento` | `20260910120000_turmas_estrutura.sql`, `20261027090100_turma_ef_ciclo_matriz.sql`, `20261027090300_turma_forma_funcionamento.sql`, `20261029090000_ofertas_sere.sql` |
| Estudante↔turma | **não há tabela**: é `vinculos_escolares_anuais.turma_id` | 1 turma por estudante por ano | idem |
| Professor↔turma | `usuario_turmas` | `usuario_id`, `turma_id`, `status ativo|inativo`, `escopo_eja text[]`, `created_by`. **Único: `(usuario_id, turma_id)`** | `20260910175408_usuario_turmas_vinculo.sql` |
| Escopo do professor (EF) | `usuario_turma_componentes` | `usuario_turma_id`, `componente_id` | remote_schema:286 |
| Componentes | `componentes_curriculares` | global, 7 linhas (Português, Matemática, Ciências, Geografia, História, Arte, Educação Física) | remote_schema; ARCHITECTURE.md |
| Componentes da turma | `turma_componentes` | `turma_id`, `componente_id` | `20260910120000:~150` |
| Ofertas | `ofertas` | global: `slug` (`ei`, `ef`, `eja`, `aee_infantil`, `curriculo_funcional`), `nome` | `20260910120000`, `20261029090000` |
| Organização da oferta | `etapas_ciclos` | por escola; `oferta_id`, `nome`, `ordem`, `codigo` (liga a `lib/ofertas-config.ts`); sem `codigo` = descontinuada | `20261027090000_ofertas_config.sql` |
| Matriz curricular | `matrizes_curriculares` | global; `oferta_id`, `nome`, `ciclo`, `campos_experiencias[]`, `direitos_aprendizagem[]`, `eixos_estruturantes[]` | `20260910120000`, `20261027090100`, `20261027090200` |
| Matriz × componentes | `matriz_componentes` | `matriz_id`, `componente_id`, `area`, `ordem` (EF: 7 componentes iguais nos dois ciclos, **PROVISÓRIO**) | `20261027090100_turma_ef_ciclo_matriz.sql` |
| Cronograma | `turma_cronograma` | forma de funcionamento por cronograma | `20261027090300` |
| Avaliação de Ingresso | `avaliacoes_ingresso` | ver 2.4 | vários |
| Contribuições | `avaliacao_contribuicoes` | ver 2.5 | `20260919090000` |
| Condição | `condicoes_estudante`, `perfil_funcional_estudante` | dados clínicos (CID) e alertas de rotina | `20260920090000_condicao_estudante.sql` |
| Notificações | `notificacoes` | gravada por trigger | `20261028100000_notificacoes.sql` |
| Plataforma | `operadores_plataforma` | fora da escola | `20261029120000` |

**Não existe**: tabela de ano letivo com semestre, tabela de PAI, objetivo, nível, estratégia, registro processual, nem catálogo de habilidades.

### 2.2 Enums e listas fixas

| Lista | Valores exatos | Onde |
|---|---|---|
| `user_role` (enum Postgres) | `administrador`, `direcao`, `secretaria`, `coordenacao_pedagogica`, `professor_regente`, `professor_regente_2`, `professor_arte`, `professor_educacao_fisica`, `profissional_complementar` | remote_schema:48; `20260924090000_add_profissional_complementar_role.sql`; `20261013120000_add_professor_regente_2_role.sql` |
| Rótulos de função (UI) | Administrador · Direção · Secretaria · **Pedagogo(a)** (valor `coordenacao_pedagogica`) · Professor(a) Regente 1 · Professor(a) Regente 2 · Professor(a) de Arte · Professor(a) de Educação Física · Profissional Complementar | `app/(app)/usuarios/schema.ts:10-20` |
| `user_status` | `ativo`, `inativo` | remote_schema:62 |
| `estudantes.situacao` (check) | `em_analise_de_ingresso`, `a_matricular`, `ativo`, `nao_elegivel`, `transferido`, `desligado`, `inativo` | `20261110090000_estudante_situacao_a_matricular.sql` |
| `turmas.status` (check) | `ativa`, `inativa`, `encerrada` | `20260910120000` |
| `avaliacoes_ingresso.status_avaliacao` | `rascunho`, `em_andamento`, `concluida`, `retificada`, `cancelada` | `20261027100000_avaliacao_versoes.sql` |
| `anos_letivos.status` | `ativo`, `planejado`, `encerrado` | `20260910120000:54-60` |
| `usuario_turmas.status` | `ativo`, `inativo` | `20260910175408` |
| Ofertas SERE | 6005, 6046, 6036, 6053, 6039, 6054, 5110 | `turmas.oferta_sere`; `lib/ofertas-config.ts` (`OFERTAS_SERE`) |
| Organizações (códigos) | `ei_estimulacao_essencial`, `ei_pre_escolar`, `aee_infantil`, `ef_ciclo_continuo`, `eja_fase_1`, `eja_fase_1_especial`, `curriculo_funcional` | `lib/ofertas-config.ts` |
| Perfis de pendência | `administrador`, `direcao`, `secretaria`, `pedagogo`, `professor`, `profissional_complementar` | `lib/pendencias/perfis.ts:15-25` |

### 2.3 Ano letivo e período

- **Ano letivo existe**: `anos_letivos (id, escola_id, ano int, status)`, `unique (escola_id, ano)`. RLS: select da escola, escrita só `administrador` (`anos_letivos_write_admin`). Não há tela de CRUD (comentário no topo de `20260910120000`: entra por seed). Escola nova ganha o ano corrente via `provisionar_escola_referencia()` (`20261111180000_escola_dados_iniciais.sql`).
- **Datas de início/término** existem **na turma** (`turmas.data_inicio` not null, `data_fim`), não no ano letivo.
- **Semestre, bimestre, trimestre, calendário**: **não existe**. Busca por `semestre|bimestre|trimestre` em `app/`, `lib/`, `components/`, `supabase/migrations/`, `docs/requisitos/` devolve só o texto do PAI (nenhum no código).
- Seed (`20260910120000`) só cria o ano 2026 `ativo`; a escola piloto pode estar sem 2027 (**não verificável no código**).

### 2.4 RLS: policies por tabela, operação e perfil

**Como o perfil é resolvido**: funções `SECURITY DEFINER` `get_user_role()` e `get_escola_id()`, que leem `public.usuarios` por `auth.uid()` (remote_schema:141-155). Não usam claim do JWT. **Não consideram `usuarios.status`.** Usuário sem linha em `usuarios` recebe `null` e é barrado em tudo.

Perfis abaixo: A = administrador, D = direção, S = secretaria, P = Pedagogo(a) (`coordenacao_pedagogica`), Prof = 4 funções de professor, PC = profissional complementar.

| Tabela | SELECT | INSERT/UPDATE/DELETE | Evidência |
|---|---|---|---|
| `estudantes` | mesma escola **e** `pode_ver_estudante_restrito(id)` | A, S, P (`estudantes_write_staff`) | `20260916151628`, `20260925090000_acesso_restrito_professor.sql`, `20261013120100_professor_regente_2_acesso.sql` |
| `vinculos_escolares_anuais` | A, D, S, P | A, S, P | `20260918090000`, `20261028090000_vinculos_select_direcao.sql` |
| `dados_escolares` | staff (A, S, P; **conferir D**, ver divergências) | A, S, P | `20260916164745` |
| `turmas`, `turma_componentes`, `turma_cronograma` | mesma escola (todos os perfis) | A, S (`*_write_gestao`) | `20260910120000`, `20261111210000_secretaria_gestao_usuarios_turmas.sql` |
| `usuarios` | mesma escola | A (qualquer); S (exceto contas `administrador`) | `20261111210000` |
| `usuario_turmas`, `usuario_turma_componentes` | escopo escola via join | A, S | `20261111210000` |
| `anos_letivos`, `etapas_ciclos`, `turnos` | mesma escola | A | `20260910120000` |
| `ofertas`, `matrizes_curriculares`, `matriz_componentes`, `componentes_curriculares` | qualquer autenticado | ninguém (seed) | idem |
| `avaliacoes_ingresso` | mesma escola **e** `pode_ver_estudante_restrito` | A, S, P; trigger exige P/A para concluir e A/P/D para cancelar/retificar | `20260916155750`, `20261027100000`, `20261027110000` |
| `avaliacao_contribuicoes` | mesma escola e `pode_ver_estudante_restrito` | A, S, P (qualquer); PC só a própria (`profissional_id = auth.uid()`), sem delete; trava por status via trigger | `20260919090000`, `20260924090100`, `20261027110000` |
| `avaliacao_relatorios` | mesma escola e `pode_ver_estudante_restrito` | INSERT A, P, D; sem update/delete | `20260919090000` |
| `condicoes_estudante`, `perfil_funcional_estudante` | mesma escola e `pode_ver_estudante_restrito` | staff | `20260920090000`, `20260925090000` |
| `*_auditoria` (8 tabelas) | staff da escola (A, S, P; turmas e usuários: A, S) | só trigger (sem policy de escrita) | `20260923090000_auditoria_ampliada.sql` |
| `notificacoes` | só as próprias | só `update` de `lida_em` | `20261028100000` |
| Storage `estudantes-fotos` | público | A, S, P na pasta da escola | `20260916151628` |
| Storage `estudantes-documentos` | **privado**, A, S, P na pasta da escola | idem | `20260916161210` |
| Storage `usuarios-fotos` | público | A, S | `20260826193900`, `20261111210000` |

**Restrição de professor** (`20260925090000`, ajustada em `20261013120100`): `pode_ver_estudante_restrito()` devolve, para Regente 1/2, Arte e EF, `professor_pode_ver_estudante()`, que checa `usuario_turmas ⨝ vinculos_escolares_anuais.turma_id` **sem olhar `usuario_turmas.status`, sem olhar o ano letivo e sem olhar componente** (comentário no código: "ignora `usuario_turma_componentes` de propósito"). PC enxerga o estudante se está em `equipe_responsavel_ids` ou tem contribuição na avaliação.

### 2.5 Auditoria e histórico

- **Mecanismo**: triggers `AFTER UPDATE` (e alguns `DELETE`/`INSERT`) `SECURITY DEFINER` gravando em tabelas `<modulo>_auditoria (campo_alterado, valor_anterior, valor_novo, alterado_por, alterado_em)`. **Não é genérico**: cada módulo tem tabela e função própria, com a lista de campos auditados escolhida à mão (ex.: `audit_estudantes_changes` audita só `situacao`; `audit_vinculos_escolares_anuais_changes` audita oferta, turma, matrícula e mais dois campos; avaliação audita 7 campos).
- **Pares existentes**: `usuarios`, `mantenedoras`, `escolas`, `turmas`, `estudantes`, `dados_escolares`, `vinculos_escolares_anuais`, `avaliacoes_ingresso`, `documentos_estudante`, `avaliacao_contribuicoes`, `condicoes_estudante`, `perfil_funcional_estudante`.
- **Painel "Histórico de alterações"**: `getAuditoriaEstudante()` (`app/(app)/estudantes/queries.ts`) lê 7 tabelas e junta em memória; a UI é `components/estudantes/historico-drawer.tsx` com rótulos por campo. Escrita pela aplicação: nenhuma (exceto RPC `retificar/cancelar_avaliacao_ingresso`, que insere linha de auditoria dentro da função).
- **Para o PAI**: padrão reaproveitável como modelo, mas é preciso tabela e trigger novos. Auditar "conteúdo de texto livre" gera valores longos em `valor_anterior/valor_novo` (já acontece com `parecer_equipe`).

### 2.6 Versionamento (retificação da Avaliação de Ingresso)

Implementado em `20261027100000_avaliacao_versoes.sql` + `20261027110000_avaliacao_conclusao_contribuicoes.sql`:
- **Versões encadeadas**: cada versão é uma linha de `avaliacoes_ingresso` (`versao`, `avaliacao_origem_id`).
- **Índices parciais**: no máximo uma versão em edição (`rascunho|em_andamento`) e uma vigente (`concluida`) por estudante.
- **Bloqueio de UPDATE por status**: trigger `avaliacoes_ingresso_imutavel` (BEFORE INSERT/UPDATE) lança exceção em linha `concluida/retificada/cancelada`. Única exceção: `concluida → retificada`, feita pela própria conclusão da versão seguinte, autorizada por `set_config('app.retificando_avaliacao', id, true)` e conferida comparando o JSON da linha.
- **Justificativa**: RPCs `retificar_avaliacao_ingresso(id, justificativa)` e `cancelar_avaliacao_ingresso(id, justificativa)`, ambas exigem justificativa e escrevem auditoria.
- **Permissão por transição**: `pode_concluir_avaliacao()` (A, P) e `pode_fechar_avaliacao()` (A, P, D).
- **Travamento dos filhos**: `avaliacao_contribuicoes_travadas()` bloqueia incluir/editar/remover contribuição quando a avaliação não está em edição.
- **Reaproveitável no PAI?** O **padrão** serve (status de vida, imutabilidade por trigger, justificativa, versão encadeada, filhos travados). O **código não**: nomes, funções e checks são específicos. Atenção: esse modelo faz da linha inteira um snapshot (cópia por `jsonb_populate_record`), o que funciona para uma tabela larga, mas o PAI terá filhos (objetivos, níveis, estratégias, registros) que também precisariam ser congelados. O trigger de "filhos travados" precisaria existir em cada filha. Efeito colateral já visto: a migration `20261116090000` precisou **desligar triggers de usuário** para um backfill de dado em linhas fechadas (`alter table ... disable trigger user`).

### 2.7 PDF

- Biblioteca: `@react-pdf/renderer` ^4.9.0 (`package.json`). Documento em `lib/pdf/avaliacao-relatorio.tsx` (351 linhas) e `lib/pdf/autorizacao-imagem.tsx`.
- Onde: **Server Action** (`app/(app)/estudantes/relatorios-actions.tsx`), `renderToBuffer` em memória, tipo `padrao` ou `completo`. Há também **prévia** (`previa`) sem gravar.
- Armazenamento: bucket **privado** `estudantes-documentos`, caminho `{escola_id}/{estudante_id}/avaliacao-v{versao}-{tipo}-{avaliacaoId}.pdf`, `upsert:false`.
- Versionamento: tabela `avaliacao_relatorios` (`versao`, `avaliacao_atualizada_em`, `gerado_por`), só-insert, `unique (avaliacao_id, tipo, versao)`. "Desatualizado" é calculado na leitura comparando `avaliacao_atualizada_em` com `updated_at`. Só gera de versão `concluida` (regra **PROVISÓRIA**).
- Quebra de página: o relatório usa `wrap={false}` em seções e blocos (linhas 103, 315) e `fixed` para marca d'água (178). **Há seções que não podem quebrar**; para o PAI (HU-27: "nunca trunca, cresce em páginas") essas seções não podem usar `wrap={false}` sobre texto longo.
- Fontes: não localizei registro de fonte customizada (`Font.register`); **a conferir** se o PDF usa Helvetica (acentos funcionam, mas é fora da identidade).
- Sem `maxDuration`/`runtime` declarados nas rotas (**não verificável no código** o limite efetivo na Vercel).

### 2.8 Contribuições complementares

- Modelo: `avaliacao_contribuicoes (avaliacao_id, profissional_id, area_contribuicao, observacoes, implicacoes_participacao, recomendacoes_escolares)`; `area_contribuicao` é check de 9 valores (serviço social, psicologia, fono, fisio, TO, pedagogia, arte, EF, outro; o PDF ainda traz `medicina` que **não está no check**, ver divergências).
- Componentes: `components/estudantes/avaliacao/` (pasta), schema em `contribuicoes-schema.ts`, ações em `contribuicoes-actions.ts` (97 linhas).
- **Reaproveitável para HU-21?** Parcialmente. O **padrão de RLS** (política aditiva "autor" para PC) e a trava por status do pai servem. O **modelo** está preso a `avaliacao_id`, ao check de áreas e a 3 campos de texto. HU-21/22 (limites da equipe multiprofissional) exigem outra cardinalidade (por semestre, por PAI), então é tabela nova com o mesmo desenho.
- **Fragilidade a herdar**: `equipe_responsavel_ids` é `uuid[]` **sem FK nem integridade** (usuário removido some do array só se a app limpar). A RLS de INSERT da contribuição **não confere se o PC está na equipe**: basta `role = profissional_complementar` e `profissional_id = auth.uid()`. A restrição "só quem é da equipe" é de UI/leitura.
- "Só o autor edita a própria" é regra de RLS para PC; para A/S/P é "qualquer" (comentário na migration `20260919090000` admite o gap).

### 2.9 Pendências

- **Calculadas na leitura**, nada gravado. Tipos em `lib/pendencias/tipos/*.ts` (9): `avaliacao_nao_iniciada`, `avaliacao_parada`, `contribuicao_pendente`, `parecer_pendente`, `matricula_pendente`, `documentos_pendentes`, `turma_organizacao_legada`, `componente_sem_professor`, `usuario_sem_primeiro_acesso`. Registro em `lib/pendencias/registro.ts`; prazos em `lib/pendencias/prazos.ts` (todos **PROVISÓRIO**); perfis em `perfis.ts`.
- **Adicionar um tipo**: criar `tipos/<tipo>.ts` com `TipoPendencia` (`tipo`, `origem`, `titulo`, `acao`, `resolve[]`, `acompanha[]`, `regra`, `prazo|severidade`, `carregar()`), listar em `registro.ts`, e criar fonte em `fontes/` se precisar de consulta nova. `Origem` é uma união fechada (`estudante|avaliacao|documentos|turma|usuario|configuracao`): **`pai` exige ampliar o tipo**.
- **Limite do modelo**: `carregar()` roda sob a RLS do usuário logado e retorna `Ocorrencia[]` sem paginação; o custo é por fonte, via `cache()`. Para PAI "por professor" o `porUsuario`/`usuarioResponsavelId` já existe (usado em `contribuicao_pendente`).
- **Notificações** (`notificacoes`, trigger `notificar()`): tipos são acontecimentos gravados; o PAI precisa de triggers próprios (nova migration + `lib/notificacoes/tipos.ts`).

### 2.10 Navegação

- `components/layout/nav-items.ts:22`: item **"Planejamentos"** → `/planejamentos`, ícone `ClipboardList`, visível a todos os perfis da escola.
- **A rota não existe**: não há `app/(app)/planejamentos/`. Hoje o clique leva a 404 (a conferir no navegador; não executei o app).
- Itens: Início, Estudantes, Planejamentos, Turmas, Usuários, Configurações.
- Não há controle de visibilidade do item da sidebar por perfil em `NAV_ITEMS` (área `escola` tem lista única).

### 2.11 Upload e Storage

| Bucket | Acesso | Escrita | Caminho |
|---|---|---|---|
| `usuarios-fotos` | público (leitura) | A, S | `{escola_id}/{usuario_id}.{ext}` |
| `estudantes-fotos` | **público** (leitura) | A, S, P | `{escola_id}/{estudante_id}.{ext}` |
| `estudantes-documentos` | **privado** (select só A, S, P) | A, S, P | `{escola_id}/{estudante_id}/...` |

- **Foto do estudante**: `estudantes.foto_url`, URL pública permanente (sem signed URL). Para o PAI isso é conveniente, mas é **dado de criança acessível por link**; ver riscos.
- **PDF do PAI**: o bucket `estudantes-documentos` só lê A, S, P, **não Direção nem professor**. Se professor e Direção precisarem baixar o PDF do PAI, a policy de storage precisa mudar (o PDF da avaliação é lido via `documentos_estudante`, com a mesma limitação).

---

## 3. Verificação da análise

### 3.1 Seção 2 da análise (itens 1 a 8, "o que já encaixa")

**Não verificável: o arquivo da análise não foi fornecido.** Pelo roteiro, os itens tratam do que já existe e encaixa. O quadro abaixo traz o que o código confirma por tema, para marcar cada item quando o arquivo chegar.

| Tema | Existe? | Evidência | Observação |
|---|---|---|---|
| Estudante com dados pessoais, foto, nascimento | Sim | `estudantes` | **Idade não é coluna**; calcula-se de `data_nascimento` (não achei função utilitária de idade reutilizável, a conferir) |
| Dados escolares/vínculo por ano | Sim, **anual** | `vinculos_escolares_anuais` | não semestral |
| Turma com oferta, organização, matriz | Sim | `turmas` | |
| Professor↔turma com escopo | Sim | `usuario_turmas` + `usuario_turma_componentes` + `escopo_eja` | sem escopo para EI |
| Funções Regente 1/2, Arte, EF | Sim | `user_role` | |
| Ano letivo | Sim (só ano) | `anos_letivos` | sem semestre |
| Oferta, organização, matriz | Sim | `ofertas`, `etapas_ciclos`, `matrizes_curriculares` | EI com campos/direitos/eixos; EF só componentes/área |
| Avaliação de Ingresso como insumo | Sim | `avaliacoes_ingresso` v≥1 concluída | `orientacoes_pai text` existe (campo de orientações para o PAI) |
| Versionamento, PDF, contribuição, pendências, auditoria, notificações | Sim | seções 2.5 a 2.9 | específicos de módulo |
| Perfil funcional/alertas de rotina | Sim | `perfil_funcional_estudante`, `perfil-funcional-alertas.ts` | candidato a insumo do PAI (sem CID) |

### 3.2 Seção 3: lacunas L1 a L8

| # | Lacuna (como o roteiro a descreve) | Veredito | Evidência e explicação |
|---|---|---|---|
| **L1** | Regente 1, Regente 2, Arte, Educação Física não existem como funções | **Incorreto** (as quatro existem). **Parcial** quanto ao escopo e à cardinalidade | Funções: `app/(app)/usuarios/schema.ts:10-20`; enum `user_role` (`20261013120000_add_professor_regente_2_role.sql`). Regente 1 e 2 têm os mesmos acessos (`20261013120100`, `lib/pendencias/perfis.ts:21-22`). **Escopo**: EF por `usuario_turma_componentes`, com regra por função em `app/(app)/turmas/professor-componentes.ts` (Arte → só Arte, Educação Física → só EF, Regente 1/2 → **todos menos Arte e EF**, e **não pode ficar sem componente**). EJA: `usuario_turmas.escopo_eja text[]` (subconjunto de áreas/unidades/eixos da turma). EI/AEE/Currículo Funcional: **sem escopo** (vínculo à turma inteira). **Restrição de quantidade: não existe**. Só `usuario_turmas_usuario_turma_unico (usuario_id, turma_id)`. Pode haver 0, 2 ou 3 Regentes 1 na mesma turma. Regente 1 e 2 **podem receber o mesmo componente** (nada impede). |
| **L2** | Pedagogo(a) sem vínculo com turma/estudante; "equipe responsável" | **Confirmado** | UI só lista como vinculáveis as 4 funções de professor (`app/(app)/turmas/queries.ts:233`, `isFuncaoProfessor`). A tabela `usuario_turmas` **aceitaria** qualquer usuário (RLS só confere escola), mas nenhum fluxo cria. O Pedagogo(a) enxerga a escola toda. `escolas.coordenador_nome/fone/email` é texto livre (`20260827104609_remote_schema.sql:53-57`), sem FK para `usuarios`. **Equipe responsável**: `avaliacoes_ingresso.equipe_responsavel_ids uuid[]`, **só da avaliação** (sem FK); é padrão copiável, não dado reaproveitável. |
| **L3** | Ano letivo, semestre, calendário | **Parcial** (ano existe; semestre e calendário não) | `anos_letivos` (`ano`, `status`). Datas de início/término **só em `turmas.data_inicio/data_fim`**. Nada de semestre/bimestre. Não há tela de gestão de ano letivo (seed e `provisionar_escola_referencia`). Só `administrador` escreve. |
| **L4** | Etapa/seriação | **Parcial** | **Turma**: `turmas.ciclo smallint (1|2)` e `turmas.etapas smallint[]` (seleção **múltipla**, validada por `getEtapasDoCicloEf` em `app/(app)/turmas/schema.ts:53-55,109-115`); só EF (`exigeCiclo` de `ef_ciclo_continuo`). **Estudante**: `vinculos_escolares_anuais.etapa_do_ciclo text` (valor único, livre), gravado no vínculo. Ou seja, a turma é multietapa e o estudante tem uma etapa textual; **a identificação do PAI pode usar a do vínculo**. Para EI/EJA/AEE/Funcional a etapa não é aplicável (compatível com HU-01 "não exigir"). |
| **L5** | Matriz curricular por oferta | **Parcial** | **EI**: `matrizes_curriculares.campos_experiencias[]` (5 campos), `direitos_aprendizagem[]` (6), `eixos_estruturantes[]` (1), preenchidos para `ei` (`20261027090200`). **EF**: `matriz_componentes` (componente + `area` + `ordem`), 7 componentes iguais nos dois ciclos (**PROVISÓRIO**). **EJA / AEE / Currículo Funcional**: a turma guarda `areas_conhecimento[]`, `unidades_ocupacionais[]`, `eixos_funcionais[]` (texto), sem catálogo estruturado na matriz. **Não existe catálogo de habilidades, objetivos de aprendizagem nem códigos BNCC**: a HU-06 ("Área → componente → habilidade/objetivo") **não tem fonte de dados hoje**. Matriz EI/EF e componentes são **globais** (sem `escola_id`). |
| **L6** | RLS, autoria, "cada um edita só o seu" | **Confirmado** | RLS é por perfil + escola (seção 2.4). Escrita por autoria só em `avaliacao_contribuicoes` (PC: `profissional_id = auth.uid()`), via **políticas aditivas** (Postgres soma por OR), sem delete. **Dificuldade para o PAI**: para "professor grava só o que é dele" é preciso (a) coluna de autor em cada filha, (b) policy por autor + vínculo ativo com a turma do PAI, (c) trigger de status do PAI. O helper `professor_pode_ver_estudante` **não filtra `status` do vínculo nem ano** (ver riscos), então "professor que saiu da turma" ainda enxerga. A trava por status (padrão de `avaliacao_contribuicoes_travadas`) é fácil de repetir. |
| **L7** | Funções multiprofissionais | **Confirmado**, com nuance | Existe **uma única função** `profissional_complementar`, distinguida por `usuarios.area_atuacao` (+ `_outro`) de `lib/area-atuacao.ts` (Serviço Social, Psicologia, Fonoaudiologia, Fisioterapia, TO, Medicina, Outro). Como entram: `avaliacoes_ingresso.equipe_responsavel_ids` + `avaliacao_contribuicoes.area_contribuicao`. `funcaoExibicao()` (`usuarios/schema.ts`) mostra a área quando preenchida. **Não há "equipe multiprofissional do estudante"**: o PC só vê estudantes onde está na equipe da avaliação ou já contribuiu (`profissional_complementar_pode_ver_estudante`). Sem avaliação de ingresso, ele não vê o estudante. |
| **L8** | Nome do Pedagogo(a) | **Parcial** | **Código**: valor de enum `coordenacao_pedagogica` (usado em toda a RLS e em `perfis.ts`). **Interface**: "Pedagogo(a)" (`usuarios/schema.ts:14`). Comentário explícito no schema: valor mantido, rótulo renomeado "a pedido do cliente piloto". Resíduos de "Coordenação" em `docs/requisitos` e no HU do PAI ("Pedagogo / Coordenação Pedagógica"). **Qualquer migration nova deve usar `coordenacao_pedagogica`**. |

### 3.3 Seção 4 da análise: casos de borda 1 a 10

**Não verificável item a item (arquivo ausente).** O roteiro pede análogos no código. Tabela por **situação**, para casar com as bordas:

| Situação | O que o código faz hoje | Evidência |
|---|---|---|
| **Troca de turma do estudante no ano** | `vinculos_escolares_anuais.turma_id` é **sobrescrito**; auditoria de `turma_id` (antes/depois); notificação `estudante_saiu_turma`/`estudante_entrou_turma` aos professores (anulam-se se não lidas). **Sem histórico estruturado de vínculos** (só log). | `20260918090000`; `20261028100000`, `20261028100100` |
| **Transferência / desligamento / inativação do estudante** | `estudantes.situacao` muda para `transferido/desligado/inativo`; auditado; notificação de saída; **vínculo e dados permanecem**; só `ativo` ocupa vaga. Nada nos dados filhos (avaliação etc.). | `audit_estudantes_changes`; `ocupacao_turmas()` |
| **Inativação de professor** | `usuarios.status = 'inativo'` bloqueia o login (`app/login/actions.ts:31`). **Não toca `usuario_turmas`**, não notifica e `get_user_role()` ignora o status. O vínculo continua `ativo`; o painel "Sua turma" e `professor_pode_ver_estudante` continuam. Pendência `componente_sem_professor` **não** considera usuário inativo (**a conferir** em `lib/pendencias/fontes/turmas.ts`). | remote_schema:141-155; `20261027120000_inicio_rpcs.sql` |
| **Desvincular professor da turma** | `usuario_turmas.status = 'inativo'` (sem apagar). `meus_estudantes_por_turma()` respeita `status`; **a RLS de leitura de estudante não respeita**. | `20260910175408`; `20260925090000` |
| **Edição concorrente** | **Sem controle**: últimas gravações vencem. Não há `updated_at` em `where`, `ETag`, versão otimista nem realtime (`grep` de `.channel(` / `realtime` vazio). Único "lock" são os triggers de status fechado. | busca em `app/`, `lib/`, `components/` |
| **Turma encerrada** | Somente leitura para dados e vínculos de professor (`turmaEncerrada()`); **sem trigger no banco** (só nas Server Actions). | `app/(app)/turmas/turma-encerrada.ts`, `professores-actions.ts` |
| **Estudante sem turma / vínculo incompleto** | Possível: `turma_id` é nullable; `a_matricular → ativo` só quando dados escolares estão completos (`camposMatriculaFaltantes`, `lib/estudantes/matricula.ts`). Ativo sem turma é barrado por `matriculaCompleta()` na aplicação, **não no banco**. | `20260918090000`; ARCHITECTURE.md (2026-11-10) |
| **Regente/Arte/EF ausente na turma** | Não bloqueia nada; gera pendência `componente_sem_professor` (EF). | `lib/pendencias/tipos/componente-sem-professor.ts` |
| **Versão/retificação de documento fechado** | Padrão completo na Avaliação (2.6). | |
| **Ano letivo encerrado** | `anos_letivos.status = 'encerrado'` existe, mas **a única regra conferida é a de turma** ("Ano letivo inativo ou encerrado não deve permitir nova turma ativa", comentário em `20260910120000`). Nada garante o efeito em vínculos. | |

### 3.4 Seção 5.5: tipos de pendência do PAI

**Não verificável com os nomes da análise (arquivo ausente).** Calculabilidade por **ingrediente**, usando o blueprint (HU-09, HU-13, HU-19, HU-23, HU-24, HU-37) como referência:

| Ingrediente do tipo | Calculável hoje? | Depende de |
|---|---|---|
| "Estudante ativo com turma e **sem PAI no período**" | **Não**, falta PAI e **semestre** | tabela `pai` + entidade de período |
| "PAI em elaboração há N dias" | Sim, com tabela do PAI | `created_at`/status (padrão de `avaliacao_parada`) |
| "PAI vigente sem registro processual há N dias" | Sim, com tabela de registros | idem |
| "Revisão aberta / vencida" | Depende da **data de revisão**, que depende do semestre | semestre/calendário |
| "PAI não encerrado após fim do semestre" | **Não**, sem datas de semestre | semestre |
| "Turma sem Regente 1/2/Arte/EF" | **Parcial**: já existe `componente_sem_professor` (EF) | regra por função (hoje por componente) |
| "Professor com blocos pendentes no PAI" | Sim, com autoria por bloco | tabela e autor por bloco |
| "Contribuição multiprofissional pendente" | Sim, padrão `contribuicao_pendente` (`porUsuario`) | equipe multiprofissional do PAI (não existe) |
| "Dado cadastral ausente na identificação" (HU-02) | Sim | fontes existentes |
| Quem **acompanha** (Pedagogo/Direção) | Sim: perfis e `acompanha[]` já existem | |

Observação de desempenho: cada tipo novo consulta sob RLS do usuário; PAI por **estudante × professor × bloco** pode gerar muitas ocorrências sem paginação.

---

## 4. Dependências da HU-01 e mapa da Identificação

### 4.1 Dependências

| Dependência | Existe? | Onde | O que falta para o PAI usar |
|---|---|---|---|
| Cadastro de Estudantes | **Sim** | `estudantes` | Busca por nome existe; "matrícula" está em `vinculos_escolares_anuais.matricula_interna`, não no estudante. |
| Dados Escolares | **Sim** | `dados_escolares` (fatos únicos) + `vinculos_escolares_anuais` (anual) | Vínculo é **anual** e **mutável**; o PAI precisa **congelar** (HU-02 RN-03 "preservar dados da versão final"). |
| Cadastro de Turmas | **Sim** | `turmas` | — |
| Vínculo estudante–turma | **Sim, embutido** | `vinculos_escolares_anuais.turma_id` | Sem histórico estruturado; sem semestre. |
| Cadastro de Usuários | **Sim** | `usuarios` | — |
| Vínculo professor–turma | **Sim** | `usuario_turmas` (+ componentes, + `escopo_eja`) | Sem papel explícito (Regente 1 etc. vem de `usuarios.funcao`), sem limite por função, sem Pedagogo. |
| Ano letivo | **Parcial** | `anos_letivos` | Falta **semestre** (e datas); falta tela de gestão. |
| Oferta Educacional | **Sim** | `ofertas` + `turmas.oferta_id/oferta_sere` + vínculo | Duas referências à oferta (turma e vínculo) podem divergir (**a conferir** no código de dados escolares). |
| Organização da Oferta | **Sim** | `etapas_ciclos` (`codigo`) + `lib/ofertas-config.ts` | Organização descontinuada continua referenciada (sem `codigo`). |
| Controle de permissões | **Parcial** | RLS por perfil | Não há permissão por módulo/ação cadastrada; é código + RLS. "Configuração institucional específica" (Direção cria PAI) não existe. |

### 4.2 É possível montar a Identificação (HU-02) só com dados existentes?

**Parcialmente. 12 de 17 campos saem de dados existentes; ano letivo, semestre, etapa e a regra de 4 papéis de professor exigem decisão ou dado novo.**

| Campo | Origem exata | Situação |
|---|---|---|
| Instituição | `escolas.nome_oficial` via `estudantes.escola_id` | Existe |
| Nome | `estudantes.nome_completo` (e `nome_social`) | Existe |
| Nascimento | `estudantes.data_nascimento` | Existe |
| Idade | derivada de `data_nascimento` (sem coluna) | Calculável |
| Foto | `estudantes.foto_url` (bucket público) | Existe (pode ser nula, avatar padrão) |
| Ano | `vinculos_escolares_anuais.ano_letivo_id → anos_letivos.ano` | Existe |
| **Semestre** | — | **Não existe** |
| Oferta | `vinculos_escolares_anuais.oferta_atual_id → ofertas` (ou `turmas.oferta_id`) | Existe |
| Organização | `vinculos_escolares_anuais.organizacao_atual_id → etapas_ciclos` | Existe |
| Turma | `vinculos_escolares_anuais.turma_id → turmas.nome` | Existe |
| Etapa/seriação | `vinculos_escolares_anuais.etapa_do_ciclo` (texto); `turmas.etapas[]` | Parcial (só EF) |
| Regente 1 | `usuario_turmas` ⨝ `usuarios.funcao = 'professor_regente'`, `usuario_turmas.status='ativo'` | **Derivado**; pode haver 0, 1 ou vários |
| Regente 2 | idem com `professor_regente_2` | Derivado |
| Arte | idem com `professor_arte` | Derivado |
| Educação Física | idem com `professor_educacao_fisica` | Derivado |
| Pedagogo(a) | **Não existe vínculo**. Opções do código: usuários `coordenacao_pedagogica` da escola (pode haver vários) ou `escolas.coordenador_nome` (texto). Em avaliação: `equipe_responsavel_ids` (outro contexto). | **Não existe como dado** |

**Leituras que a RLS impede**: Pedagogo(a) (A, D, S, P) lê `vinculos_escolares_anuais`; **professor não lê** (só via funções `SECURITY DEFINER`, como `meus_estudantes_por_turma()`). A identificação para professor precisa de RPC ou de cópia no PAI no momento da criação. Isso é compatível com RN-HU01-06 (carregar do vínculo) mas **incompatível com leitura direta** pelo professor.

**Efeito do "vínculo muda depois"**: HU-02 RN-03 exige preservar no encerrado. Como o vínculo é sobrescrito, **a cópia no PAI é inevitável**, o que contradiz RN-HU01-05/RN-HU02-01 para campos que viram histórico.

---

## 5. Perguntas ao P.O: reclassificadas

**As 23 perguntas estão na seção 7 do arquivo ausente.** Não as reclassifico uma a uma. Respondo abaixo as perguntas **prováveis** (derivadas das HUs e do blueprint); o código decide ou ajuda nestas. Depois que o arquivo existir, o mapeamento é imediato.

| Tema provável | Classe | Resposta do código |
|---|---|---|
| Regente 1 e 2 existem? | **Respondida pelo código** | Sim, como funções distintas e permissões iguais (`usuarios/schema.ts:10-20`). |
| Quantos Regentes por turma? | **Respondida** | Sem limite (nada impede). Se for regra de negócio, depende do P.O: **Só o P.O responde se deve virar restrição**. |
| Pedagogo(a) tem turma? | **Respondida** | Não. Criar vínculo é decisão do P.O. |
| Existe semestre? | **Respondida** | Não existe; precisa ser criado. **Como** (por escola? por ano?) é do P.O. |
| Quem cria PAI? | **Parcial** | Permissões do código: Pedagogo(a) já tem escrita em estudante/avaliação; Direção não tem escrita em estudante. HU-34 diz que Direção só cria "por configuração": **configuração não existe**. |
| Quem valida/encerra? | **Parcial** | Padrão da Avaliação: concluir = A, P; retificar/cancelar = A, P, D. Reaplicável; escolha é do P.O. |
| Troca de turma no meio do semestre | **Parcial** | Código sobrescreve `turma_id`. O que acontece com o PAI e com o professor novo/antigo: **só o P.O responde**. |
| Quem enxerga PAI de estudante em outra turma (professor antigo)? | **Parcial** | `professor_pode_ver_estudante` ignora status do vínculo; hoje o professor desvinculado **continua vendo** (bug de RLS, ver riscos). |
| Foto: usar a do cadastro? | **Respondida** | Sim, `estudantes.foto_url`; opcional; público. **LGPD sobre foto de criança em URL pública: só o P.O/jurídico.** |
| Dados clínicos no PAI (CID, laudo)? | **Parcial** | Existem em `condicoes_estudante` com RLS ampla de leitura e restrita a professores do estudante; **o que entra no PAI e no PDF**: só o P.O. |
| IA e LGPD (P.O 22) | **Parcial** | Nenhuma infraestrutura de IA instalada (ver seção 8). Decisão de provedor, local de processamento e consentimento: **só o P.O + jurídico**. |
| PDF "modelo SEED" (HU-26) | **Só o P.O responde** | O modelo oficial não está no repositório. |
| Quantos PAI por estudante por ano | **Parcial** | Vínculo é 1 por ano; PAI semestral implica 2 por vínculo (índice parcial como o de `avaliacoes_ingresso_uma_vigente`). |
| Prazos (revisão, pendência atrasada) | **Só o P.O responde** | Todos os prazos atuais são provisórios (`prazos.ts`). |
| Dado de origem em PAI encerrado | **Parcial** | Código não congela nada; é decisão de desenho (cópia vs. referência). |

---

## 6. Divergências documentos × código

| # | Documento | Diz | Código faz |
|---|---|---|---|
| 1 | HU do PAI, HU-01 e HU-33 | "Pedagogo / **Coordenação Pedagógica**" e "Coordenador(a) Pedagógico(a)" | Perfil único **Pedagogo(a)** (enum `coordenacao_pedagogica`). |
| 2 | HU do PAI, HU-01/02 | Regente 1, Regente 2, Arte, EF como "profissionais vinculados à turma" | São funções do usuário, **sem papel no vínculo**. |
| 3 | HU do PAI, HU-01 pré-condição | "Deve existir semestre correspondente" | Não existe. |
| 4 | HU do PAI, HU-01 | "Estudante + vínculo escolar + ano + semestre" e "vínculo escolar ativo no período selecionado" | Vínculo é anual (`unique (estudante, ano)`), **sem status ou vigência**. "Vínculo ativo" = `estudantes.situacao = 'ativo'`. |
| 5 | HU do PAI, HU-01 ("matrícula, quando disponível") | busca por matrícula | `matricula_interna` está no vínculo, não no estudante. |
| 6 | `docs/requisitos/cadastro-estudante.md:432, 549 (QA41)` | Coordenação **"reabre avaliação"**, status **"Reaberta"** | Status `reaberta` **removido**; fluxo é **retificar** (nova versão com justificativa). `20261027100000_avaliacao_versoes.sql`. |
| 7 | `docs/requisitos/cadastro-estudante.md` | Status "Não iniciada" | `rascunho` (renomeado). |
| 8 | `docs/requisitos/cadastro-mantenedora.md:7, 55` | "mantenedora poderá ser uma **APAE**" | Terminologia oficial: **escolas especializadas** (`inicio-pendencias.md:15`). |
| 9 | `docs/ARCHITECTURE.md` (seção Banco de dados) | `user_role` com **7** valores; `turmas`, `etapas_ciclos`, `turnos` "ainda vazios… sem módulo"; "escritas só `administrador`" | Enum com **9** valores; turmas completas; escrita de turmas e usuários também por **secretaria** (`20261111210000`); `anos_letivos` e `ofertas` existem. |
| 10 | `docs/ARCHITECTURE.md` (seção Auditoria) | triggers só de `usuarios` e vínculos | Há 12 pares de auditoria (2.5). |
| 11 | `docs/ARCHITECTURE.md` (Cadastro estudante, 2026-11-10) | "`assinaturas` continua no banco (sem uso)" | Coerente, mas `nivel_apoio` e `areas_apoio` também ficaram sem uso (`20261116090000`: `apoios_por_area jsonb`). |
| 12 | `docs/ARCHITECTURE.md` (seção Homepage) | "ofertas: ei, ef, eja, aee_infantil, curriculo_funcional" ✓, mas a seção de Banco cita só 3 | divergência interna do documento. |
| 13 | `lib/pdf/avaliacao-relatorio.tsx` | `AREA_CONTRIBUICAO_LABEL` inclui `medicina` e **não** `arte`, `educacao_fisica` | Check do banco (`20260919090000`) tem `arte` e `educacao_fisica` e **não** tem `medicina` (a conferir se uma migration posterior alterou o check; `20261013100000_area_atuacao_medicina.sql` trata de `usuarios.area_atuacao`, não de `area_contribuicao`). Contribuição com `medicina` ou rótulo faltante pode quebrar. |
| 14 | `CLAUDE.md` (lista de `docs/requisitos`) | não lista `cadastro-turma.md` | arquivo existe. |
| 15 | `cadastro-turma.md:149` | alterar oferta de turma com PAI "deve ser bloqueado ou exigir justificativa" | O código audita `oferta_id`, mas não conhece PAI. Futuro. |
| 16 | `inicio-pendencias.md` / ARCHITECTURE | "Sino" depende de `usuarios.senha_definida` | OK; **não é divergência**, é registro. |
| 17 | `cadastro-usuario.md:43-44` | Regente 1 e 2 documentados | **Coerente** (a divergência citada no roteiro está só na análise, não neste doc). |

---

## 7. Dados de desenvolvimento

Fonte: `scripts/seed-pendencias-dev.ts` (1011 linhas) e `scripts/bootstrap-dev.ts`. **Estado do banco vivo: não verificável no código** (não consultei o banco). Conforme `ARCHITECTURE.md`, o seed roda **no próprio projeto Pertency** (não há projeto de dev separado), em escola à parte "Escola Especializada Caminhos".

### O seed atual tem estudantes aptos a ter um PAI?

- **Estudantes `ativo` com vínculo e turma: 5** (João Pedro Alves, Valentina Dias, Bernardo Lopes, Pedro Henrique Silva, Lucas Almeida), **todos na mesma turma** "EF 2º Ciclo A · Tarde" (EF, organização `ef_ciclo_continuo`, turno Tarde), vínculo no ano letivo ativo (2026). Os demais estudantes do seed estão em ingresso, `a_matricular` ou `nao_elegivel`.
- **Professores vinculados a essa turma**: apenas **Paulo Mendes (`professor_regente`)**, com todos os componentes **exceto** Arte e Educação Física (`SEM_PROFESSOR`, deliberado para gerar `componente_sem_professor`). Renata Costa (`professor_arte`) existe, mas **não está vinculada** e nunca definiu senha (`convidadoHaDias: 10`).
- **Usuários do seed (7)**: administrador, direção, secretaria, Pedagoga (Carla Souza), Regente 1 (Paulo), profissional complementar (Beatriz Nunes, fonoaudiologia), professor de Arte (Renata).
- **Ausências**: **Regente 2 (nenhum), Educação Física (nenhum), Arte vinculado (nenhum), turma de EI/EJA com estudantes ativos (as 3 "turmas legadas" não têm estudantes)**.
- Resultado: **hoje só 1 cenário de PAI** (EF, 1 regente, sem Arte/EF/Regente 2) com 5 estudantes. Os casos de CA-05 (Regente 2 inexistente) já ocorrem; os casos positivos (turma completa) **não**.
- Aptos pelas regras do HU-01: os 5 (ativos, vínculo, turma). **Faltam semestre e o conceito de PAI**.

### O que faltaria para testar o ciclo completo com o P.O

1. **Semestre** (e ano 2027, se os semestres forem do ano seguinte).
2. Uma turma **completa**: Regente 1, **Regente 2**, Arte e **Educação Física**, com senha definida e vínculo ativo; e um caso **só com um Regente**.
3. **Turmas de EI e de EJA com estudantes ativos** (a referência curricular da HU-06 muda por oferta).
4. **Mais de um profissional complementar** (hoje só fono), em áreas diferentes, na equipe do estudante, para HU-21/22 (limites).
5. **Estudante com Avaliação de Ingresso concluída** que vira PAI (hoje os ativos foram criados pela via direta do seed; **conferir** se têm avaliação).
6. **Casos de borda**: estudante transferido no meio do semestre, troca de turma, professor inativado, professor novo, PAI do semestre anterior encerrado.
7. **Catálogo de habilidades/objetivos** (não existe; sem ele, a HU-06 não é testável com dados reais).
8. Perfis para validação: **mais de um Pedagogo(a)** (hoje 1), **Direção** (existe), para testar `validar`/`encerrar`.

---

## 8. Riscos e restrições técnicas

### 8.1 RLS, performance, payload, realtime

- **`professor_pode_ver_estudante` ignora `usuario_turmas.status` e o ano**: professor desvinculado (`inativo`) ou de turma de ano passado **continua com SELECT** em `estudantes`, `avaliacoes_ingresso`, `condicoes_estudante` (inclui CID), `perfil_funcional_estudante`, relatórios. Para o PAI (dados pedagógicos de criança) é **risco de LGPD já existente**; qualquer RLS nova que reaproveite o helper herda o problema. `20260925090000_acesso_restrito_professor.sql`.
- **`get_user_role()` ignora `usuarios.status`**: usuário inativado mantém acesso por RLS até o JWT expirar; a validação de inativo é só no login (`app/login/actions.ts:31`). `docs/ARCHITECTURE.md` (Desempenho) confirma sessão validada localmente com `getClaims()`.
- **RLS com sub-selects e `SECURITY DEFINER` por linha**: `pode_ver_estudante_restrito(id)` roda por linha em listas de estudantes e a policy de `avaliacao_contribuicoes` faz subselect em `avaliacoes_ingresso`. Para um PAI com filhos (objetivos, registros processuais, **muitos por semestre**) o custo cresce. **Sem índices específicos para o helper** (`vinculos_escolares_anuais(turma_id)`, `usuario_turmas(usuario_id, turma_id)`): só o `unique` de `usuario_turmas`. A conferir com `explain` quando houver volume (**não verificável no código**).
- **Funções `SECURITY DEFINER` para leitura que a RLS não permite** (padrão já usado: `ocupacao_turmas`, `meus_estudantes_por_turma`). Útil para a identificação do professor (HU-02), mas cada uma é um ponto de vazamento se esquecer `get_escola_id()`.
- **Notificações**: grupo por `quantidade`; PAI com muitos eventos exige novos tipos; **sem tempo real** (recarrega a cada navegação via Server Action). Registro processual colaborativo "ao vivo" (blueprint: modo aula) precisaria de Realtime, que **não está em uso**.
- **Payload**: Server Actions e páginas leem texto longo inteiro; não há paginação nos históricos (`getAuditoriaEstudante` lê 7 tabelas e junta em memória). PAI com registros processuais acumulados por semestre precisa de paginação própria.

### 8.2 Geração de PDF longo (HU-27)

- `renderToBuffer` roda **em memória no mesmo request** da Server Action; **sem `maxDuration`, sem fila, sem streaming**. Em Vercel (função em `gru1`, `vercel.json`) o tempo e a memória são limitados; PDFs com dezenas de páginas, fotos e texto longo podem estourar (**não verificável no código**; é preciso teste de carga com conteúdo real).
- Seções com `wrap={false}` (`avaliacao-relatorio.tsx:103,315`) **truncam/empurram** conteúdo maior que uma página. O PAI não pode herdar isso.
- Foto do estudante no PDF: buscar URL pública no momento da geração (rede externa a partir do renderizador).
- Versão do PDF é por `avaliacao_atualizada_em`; para o PAI, "desatualizado" depende de `updated_at` do pai **e dos filhos**.

### 8.3 Concorrência de edição

- **Sem controle otimista** (nenhum `where updated_at = ...`, sem coluna de versão de linha, sem realtime). Dois professores editando o mesmo PAI: **última gravação vence** em campos de texto único. Vale para campos compartilhados do HU-03 (Potencialidades/Dificuldades em **dois campos únicos**).
- Mitigação por desenho (fora de escopo aqui): filhas por **autor** (uma linha por bloco/profissional) em vez de campo único compartilhado.

### 8.4 IA e serviços externos

- **Nenhuma infraestrutura de IA**: nenhum SDK de IA em `package.json`, nenhuma variável de IA em `.env.local` (chaves presentes: `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY`, `VERCEL_OIDC_TOKEN`, as três de seed), nenhuma Edge Function, nenhuma rota de API. Dependências externas: Supabase (sa-east-1), Vercel (gru1).
- **Onde os dados seriam processados**: hoje 100% em São Paulo (banco e funções). Qualquer chamada de IA enviaria dados de criança **para fora** dessa região e do projeto; a decisão (P.O 22) é pré-requisito. Também vale o aviso do `CLAUDE.md` global: dados pessoais/clínicos não vão para serviços externos sem decisão.
- `SUPABASE_SERVICE_ROLE_KEY` já existe no deploy das escolas (usada em `lib/supabase/admin.ts` para provisionar login). Qualquer worker de IA/PDF assíncrono não deve reaproveitá-la sem camada de escopo.

### 8.5 Débitos técnicos herdados pelo PAI

1. Ver 8.1 (helper de visibilidade sem `status` do vínculo; `get_user_role` sem `status`).
2. **Auditoria por módulo e por campo escolhido à mão**: o PAI terá de duplicar o padrão; campos longos de texto vão para `valor_anterior/valor_novo`.
3. **`equipe_responsavel_ids uuid[]` sem FK**.
4. **Contribuição por PC sem checagem de "estar na equipe"** na RLS de INSERT.
5. **Vínculo anual mutável sem histórico** (impacta HU-02 RN-03 e HU-28 "PAI do próximo semestre").
6. **Matriz EF provisória** (7 componentes iguais nos dois ciclos); EJA/AEE/Funcional sem catálogo.
7. **Rota `/planejamentos` inexistente** com item de menu ativo.
8. **`ARCHITECTURE.md` e docs de requisito defasados** (seção 6).
9. **Prazos e regras `PROVISÓRIO`** espalhados (`prazos.ts`, `pode_fechar_avaliacao`, etc.); a PAI herdará o mesmo hábito, mas **sem tabela de configuração**.
10. **Seed roda no próprio projeto de produção/piloto** (`SUPABASE_DEV_PROJECT_REF` aponta para o mesmo projeto Pertency), o que limita testes destrutivos do ciclo do PAI.
11. **Tipos gerados** (`lib/supabase/types.ts`) precisam de regeneração a cada migration (checar no fluxo).
12. **Bucket `estudantes-documentos` só lê A, S, P**: Direção e professor não baixam o PDF (ver 2.11).
13. **Backfills em linhas "fechadas" exigem desligar triggers de usuário** (`20261116090000`); com o PAI o mesmo vai ocorrer.

---

## 9. Perguntas novas (surgidas lendo o código)

1. **Semestre**: é entidade por escola (datas livres) ou por ano letivo (1º/2º fixos)? Quem cadastra? Pode haver escola com ano letivo contínuo (EJA, Currículo Funcional, AEE) ou com ciclo diferente do semestral?
2. **PAI semestral × vínculo anual**: o PAI aponta para o **vínculo anual** ou para uma "matrícula no semestre"? Se o estudante trocar de turma no semestre, o PAI muda de turma, permanece na original ou é encerrado/interrompido?
3. **Quem é "o Regente 1 da turma"?** Como não há limite por função, o que o PAI faz quando há **dois** `professor_regente` na turma? Mostra todos? Exige restrição de 1 por função?
4. **Regente 1 e Regente 2 podem lecionar o mesmo componente?** O código permite. O PAI precisa distinguir "autoria por componente" ou "por professor"?
5. **Pedagogo(a)**: é **um por escola**, **um por turma** ou **um por PAI**? Entra em `usuario_turmas` (hoje só professor) ou em campo do PAI? `escolas.coordenador_nome` (texto) continua sendo fonte?
6. **Professor desvinculado ou inativado no meio do semestre**: o PAI preserva os blocos dele (autoria)? O vínculo antigo continua dando leitura (hoje continua por bug)?
7. **Direção cria PAI "por configuração" (HU-34)**: onde fica essa configuração? Não existe tabela de parâmetros da escola para isso.
8. **PAI de EI, EJA, AEE e Currículo Funcional**: a HU-06 só descreve EI/EF/EJA. **AEE infantil e Currículo Funcional** (ofertas existentes) não têm referência curricular definida na HU. Qual é a fonte?
9. **Catálogo de habilidades/objetivos**: quem fornece e mantém (global ou por escola)? Hoje as matrizes são globais e provisórias. É a **dependência mais pesada** (HU-05/06/14).
10. **Quem pode ver o PAI?** Professor vê só estudantes da turma (RLS atual); **Direção** vê tudo da escola; **profissional complementar** hoje só vê estudantes onde está na equipe da Avaliação. Para HU-21 (contribuição multiprofissional do PAI) o PC precisa de nova regra de visibilidade (equipe do PAI?).
11. **Dados clínicos (condição, CID, laudo)** entram no PAI ou no PDF? Hoje `condicoes_estudante` tem CID e a RLS de leitura a professores é por turma (e sem filtrar status do vínculo).
12. **Foto no PDF e na tela**: bucket público e URL permanente. Aceitável para documento circulante?
13. **Retificação/versão do PAI**: replica o modelo da Avaliação (nova linha encadeada) ou o PAI é um documento vivo com "revisões" internas (HU-13 a HU-19)? O blueprint parece apontar o segundo; o padrão existente é o primeiro.
14. **Auditoria**: o "Histórico do PAI" (HU-30) exibe a auditoria em nível de campo (como no estudante) ou de evento? O padrão atual é por campo.
15. **Notificações**: o sino do PAI usa o mesmo mecanismo (trigger → `notificar()`) e agrupa por tipo e registro. Quais eventos entram?
16. **Estudante em `a_matricular`/`ingresso`** pode ter PAI? O HU-01 exige "vínculo escolar ativo", mas o código só tem vínculo para `ativo`.
17. **Ano letivo encerrado**: bloqueia criação/edição do PAI? Hoje o status do ano só afeta a criação de turma ativa.
18. **Rota `/planejamentos`**: o item de menu "Planejamentos" é o lugar do PAI, ou o PAI entra dentro do estudante (aba) e "Planejamentos" é outro módulo?
19. **Ambiente de teste**: o seed roda no mesmo projeto que o piloto; haverá projeto de dev/homologação antes de rodar o ciclo do PAI com o P.O?
20. **Limite de tamanho**: há expectativa de volume (registros processuais por estudante por semestre)? Define paginação e geração de PDF.

---

# Apêndice A. Verificação item a item da análise (arquivo recebido depois)

Referências "§" são seções de `pertency-pai-analise.md`. Evidências detalhadas estão nas seções 2 a 8 acima.

## A.1 Seção 2 da análise (o que já encaixa)

| # | Afirmação | Veredito | Evidência / explicação |
|---|---|---|---|
| 1 | Avaliação registra potencialidades, dificuldades, necessidades, nível e áreas de apoio; tem bloco "Orientações iniciais para o PAI"; nada liga ao PAI | **Parcial** | Existe `avaliacoes_ingresso.orientacoes_pai` (`app/(app)/estudantes/queries.ts:241,270`). **Não há colunas "potencialidades" nem "dificuldades"**: há `habilidades_conceituais/sociais/praticas`, `dimensao_participacao`, `contexto_*`, `fatores_facilitadores`, `barreiras_identificadas`, `necessidades_especificas`. Apoio é `apoios_por_area jsonb` (área, nível, justificativa; `20261116090000`); `nivel_apoio`/`areas_apoio` ficaram legados. "Nada liga ao PAI" confirmado (não há PAI). |
| 2 | Contribuições têm quase os mesmos campos de HU-21; dá para reaproveitar componente e tabela | **Parcial** | Campos: `profissional_id`, `area_contribuicao`, `observacoes`, `implicacoes_participacao`, `recomendacoes_escolares`, `created_at` (`20260919090000`). Servem de padrão. Mas a tabela é presa a `avaliacao_id`, ao check de áreas (e o PDF diverge, ver divergência 13) e não tem limites da equipe (HU-22). Reaproveita-se o **desenho**, não a tabela. |
| 3 | Versionamento/imutabilidade: construir a infraestrutura uma vez para os dois módulos | **Parcial** | Padrão existe e funciona (seção 2.6), mas está **implementado só para `avaliacoes_ingresso`** (trigger, RPCs e checks próprios). Não há infraestrutura compartilhada; "uma vez" exigiria extrair. PDF ligado à versão: confirmado (`avaliacao_relatorios`). |
| 4 | Shell já tem painel "Histórico de alterações" | **Parcial** | Painel é **do estudante** (`components/estudantes/historico-drawer.tsx`), alimentado por 7 tabelas `*_auditoria` (triggers) e juntado em `getAuditoriaEstudante()`. Não é genérico nem do shell. |
| 5 | Homepage recebe PAI como novos tipos (`/lib/pendencias/tipos/*.ts`); já cobre "profissional ausente" | **Confirmado** | `lib/pendencias/registro.ts`, `types.ts`. Ressalvas: `Origem` é união fechada (precisa incluir `pai`); `componente_sem_professor` existe só para EF/componente, não por função. |
| 6 | HU-06 se apoia em `ofertas_config` + matriz da turma | **Parcial** | Oferta/organização/matriz existem (`lib/ofertas-config.ts`, `matrizes_curriculares`, `matriz_componentes`). Para EI há campos/direitos/eixos; para EF só componentes por área; **não há habilidades/objetivos** (ver L5). |
| 7 | Regente 1/2, Arte, EF são funções com mesmas permissões; identificação monta lista a partir dos professores vinculados | **Confirmado**, com ressalva | `usuarios/schema.ts:10-20`; `20261013120100`. Ressalva: papel vem de `usuarios.funcao`, **sem limite por função**, pode dar 0/1/vários. A observação final ("doc de Usuários cita só Professor(a) Regente") é **Incorreta para este repositório**: `docs/requisitos/cadastro-usuario.md:43-44,141,143,173,394` já cita Regente 1 e 2 (o doc do projeto Claude.ai pode ser outro, **não verificável no código**). |
| 8 | Sidebar já tem "Planejamentos" | **Parcial** | `components/layout/nav-items.ts:22`, mas **a rota `/planejamentos` não existe** (sem `app/(app)/planejamentos/`). |

## A.2 Seção 3 da análise (L1 a L8)

| # | Veredito | Nota (evidência na seção 3.2) |
|---|---|---|
| L1 | **Confirmado** | "Resolvida em parte" correto. Falta decidir cardinalidade: hoje **sem limite** por função e sem pendência de "turma sem Regente 1" (só `componente_sem_professor` por componente EF). |
| L2 | **Confirmado** | Regra 15 existe em `cadastro-usuario.md:324`. Nenhum campo de "pedagogo de referência" na turma; só `escolas.coordenador_*` (texto). |
| L3 | **Confirmado** | Turma tem `data_inicio`/`data_fim`; `anos_letivos` só ano+status; nenhum semestre. |
| L4 | **Parcial** | Turma EF: `ciclo` + `etapas smallint[]` (múltipla), confirmado. Estudante: **a coluna `vinculos_escolares_anuais.etapa_do_ciclo` existe no banco mas nenhum código a lê ou grava** (só aparece em comentário de `turmas/actions.ts:24`). "Etapa individual fora do escopo" confirmado na prática. |
| L5 | **Confirmado** | Sem catálogo de habilidades/objetivos; EJA guarda áreas/unidades/eixos como texto na turma. |
| L6 | **Parcial** | "Hoje só `administrador` grava" é **Incorreto**: grava A, S, P (estudantes, avaliação, vínculos) e A, S (turmas, usuários). "PAI é o primeiro módulo com escrita por autoria" é **Incorreto**: `avaliacao_contribuicoes` já tem escrita por autor (PC, `profissional_id = auth.uid()`). Mas é o **primeiro para professor** e com vários blocos por autor; a necessidade de plano técnico próprio se mantém. |
| L7 | **Incorreto** | A função `profissional_complementar` **existe** (`20260924090000`), com `usuarios.area_atuacao` (Serviço Social, Psicologia, Fono, Fisio, TO, Medicina, Outro; `lib/area-atuacao.ts`). A Avaliação identifica por `equipe_responsavel_ids`. Falta apenas o vínculo do PC ao **estudante/PAI** (hoje só via Avaliação). |
| L8 | **Parcial** | Interface já diz "Pedagogo(a)"; enum interno é `coordenacao_pedagogica`. Terminologia errada só no HU do PAI. |

## A.3 Seção 4: casos de borda

| # | Borda | O código já trata algo parecido? | Veredito |
|---|---|---|---|
| 1 | Transferência/desligamento com PAI vigente | `estudantes.situacao` vira `transferido/desligado/inativo` com auditoria e notificação de saída; **nada nos dados filhos** e nenhum conceito "Interrompido". | **Confirmado** (lacuna) |
| 2 | Troca de turma no semestre | `vinculos.turma_id` **sobrescrito**; auditoria + notificação entrou/saiu; sem histórico estruturado de vínculos. | **Confirmado**, e agrava: o vínculo não guarda a turma do semestre |
| 3 | Professor sai/é inativado, objetivos órfãos | `usuario_turmas.status='inativo'` (sem apagar). **Inativar usuário não mexe nos vínculos**, nem notifica. Nada de transferência de responsabilidade. Pendências não consideram usuário inativo (a conferir em `fontes/turmas.ts`). | **Confirmado** |
| 4 | "Propor revisão" | Não existe em nenhum módulo. Mais próximo: `retificar_avaliacao_ingresso` (direto, por A/P/D, com justificativa). | **Confirmado** |
| 5 | Registro processual em revisão | Não existe análogo. | **Confirmado** |
| 6 | Família ausente / tentativa de contato | Não existe. "Ciência da família" não foi encontrada como campo estruturado na Avaliação (`informacoes_familia` é texto; **ciência está adiada**, ver ARCHITECTURE "Fora do escopo"). A afirmação do §5.6 de que ela "já existe como padrão" é **Incorreta**. | **Parcial** |
| 7 | Revisão sem alteração/cancelar | Análogo: `cancelar_avaliacao_ingresso` só para `rascunho/em_andamento`, com justificativa. Retificação concluída sem mudanças não tem cancelamento. | **Confirmado** |
| 8 | Fim do semestre com PAI em elaboração | Sem semestre; análogo fraco: ano letivo `encerrado` não afeta nada além de nova turma. | **Confirmado** |
| 9 | Mais de um vínculo no período | **Não ocorre hoje**: `unique (estudante_id, ano_letivo_id)` garante um por ano. A borda só existiria se o PAI passar a ter vínculo próprio por semestre. | **Incorreto** (impossível no modelo atual) |
| 10 | Edição simultânea | **Sem controle** (nem otimista nem realtime). Último que grava vence. Único bloqueio: triggers de status fechado. | **Confirmado** |

## A.4 Seção 5.5: tipos de pendência (calculabilidade)

| Tipo | Calculável hoje + tabelas do PAI? | Depende de |
|---|---|---|
| `pai_nao_criado` | **Não** | semestre vigente (L3), tabela de PAI |
| `pai_elaboracao_parada` | Sim (padrão `avaliacao_parada`) | tabela de PAI; prazo provisório |
| `objetivo_incompleto` | Sim | tabela de objetivos com nível/estratégia |
| `objetivo_sem_registro` | Sim | tabela de registros; prazo provisório |
| `revisao_aguardando_validacao` | Sim | status e revisões do PAI |
| `objetivo_sinal_revisao` | Sim (regra sobre últimos N registros) | registros processuais; N provisório |
| `pai_encerramento_proximo` | **Não** | datas de fim do semestre (L3) |
| `pai_profissional_ausente` | **Parcial** | regra por função (hoje só componente EF); decidir L1; resolver = Administrador (RLS: Secretaria também escreve turmas/vínculos desde `20261111210000`, então "Secretaria" pode resolver) |
| `pai_pendencia_cadastral` | Sim | fontes existentes; definir que campos contam (Pedagogo(a) hoje não existe como dado) |

Notas: `resolve` precisa ser subconjunto dos perfis com escrita (regra de `types.ts`); `Origem` precisa de `pai`; painel "Sua turma" usa `meus_estudantes_por_turma()` (só `ativo` e vínculo `ativo`).

## A.5 Seção 5.4, 5.6 e 6 (afirmações sobre o código)

| Afirmação | Veredito | Nota |
|---|---|---|
| 5.4 Painel lateral com dados da avaliação concluída é só consulta | **Parcial** | Professor só lê a avaliação se a turma dele inclui o estudante (RLS), mas `avaliacoes_ingresso` é **ampla em conteúdo clínico**; expor o texto a todos os professores da turma é decisão de privacidade. Versão vigente = `status='concluida'` (índice único), fácil de achar. |
| 5.6 "Ciência da família já existe como padrão" | **Incorreto** | adiada, não implementada. |
| 6 IA | **Confirmado** | zero infraestrutura (seção 8.4). |

## A.6 Seção 7: as 23 perguntas ao P.O

| # | Classe | O que o código diz |
|---|---|---|
| 1 | **Parcialmente** | Código **permite** N de cada função e turma sem nenhuma; nenhuma pendência por função. Decidir é do P.O. |
| 2 | **Parcialmente** | Não há campo nem vínculo; `escolas.coordenador_*` é texto. Decisão do P.O. |
| 3 | **Parcialmente** | Não há calendário; `anos_letivos` sem gestão (só seed e `provisionar_escola_referencia`; só A escreve). Fonte das datas: P.O. |
| 4 | **Parcialmente** | `etapa_do_ciclo` do vínculo existe e está **sem uso**; turma tem `etapas[]`. Só EF usa etapa. |
| 5 | **Só o P.O responde** | Matrizes globais provisórias (EF com 7 componentes iguais nos dois ciclos). |
| 6 | **Parcialmente** | Função única `profissional_complementar` + `area_atuacao` (lista no código); cada profissional é usuário com login. Quais funções as escolas têm: P.O. |
| 7 | **Só o P.O responde** | Nada no código. (`nivel_apoio` da Avaliação é outra escala: intermitente/limitado/extensivo/pervasivo.) |
| 8 | **Só o P.O responde** | idem |
| 9 | **Parcialmente** | Transição de `situacao` existe e audita; ligar ao PAI é decisão. |
| 10 | **Parcialmente** | Código sobrescreve a turma do vínculo e avisa professores; destino dos objetivos: P.O. |
| 11 | **Só o P.O responde** | Padrão análogo: retificação direta por A/P/D com justificativa. |
| 12 | **Parcialmente** | "Planejamentos" é item de menu **sem rota**; estudante tem abas via `?aba=`. Decisão de navegação: P.O. |
| 13 | **Só o P.O responde** | — |
| 14 | **Só o P.O responde** | — |
| 15 | **Só o P.O responde** | — |
| 16 | **Só o P.O responde** | Sem semestre, nada a herdar. |
| 17 | **Só o P.O responde** | Análogo: cancelar só em rascunho/andamento. |
| 18 | **Só o P.O responde** | Modelo SEED não está no repositório; PDF versionado por `avaliacao_atualizada_em`, "prévia" sem gravar existe (`previa`). |
| 19 | **Só o P.O responde** | Tecnicamente viável (pendências já agregam por turma). |
| 20 | **Só o P.O responde** | Não há Realtime nem PWA; hoje sessão validada localmente (`getClaims()`). |
| 21 | **Só o P.O responde** | — |
| 22 | **Parcialmente** | Código: nenhum SDK/chave de IA, tudo em `sa-east-1` e `gru1`. LGPD é do P.O/jurídico. |
| 23 | **Parcialmente** | Não há auditoria de leitura em nenhum módulo; só alterações. Exigir acesso = trigger não serve (SELECT), seria escrita pela aplicação. |

## A.7 Consequências para a análise do Claude.ai

1. Corrigir: **L7** (função multiprofissional existe), **L6** ("só administrador grava" e "primeiro com autoria"), **L4** (coluna individual existe mas é morta), **§5.6** (ciência da família não existe), **borda 9** (impossível hoje), e a observação do §2 sobre o doc de Usuários.
2. Acrescentar: o vínculo é anual e mutável (borda 2 e identificação congelada), RLS de professor ignora `status` do vínculo, `get_user_role()` ignora `status` do usuário, rota `/planejamentos` inexistente, e ausência de qualquer infra de IA.
3. O blueprint cita `pai_pendencia_cadastral` e "sinalizado para Coordenação": no código o destino é Pedagogo(a) (`coordenacao_pedagogica`).

# Sistema de Consultório

Sistema de gestão para consultório de psicanálise. Roda localmente no navegador (localhost), sem custo de infraestrutura, com banco de dados SQLite em arquivo único.

---

## Funcionalidades implementadas

### Pacientes
- Cadastro completo com nome, CPF (único, com máscara automática), data de nascimento e cálculo automático da idade
- Telefone e e-mail
- Horário de início das sessões e frequência semanal
- Valor por sessão e modelo de cobrança (Mensal, Por sessão, Mensal Social, Sessão Social)
- Contato de emergência (nome + telefone)
- Contato do psiquiatra (nome + telefone)
- Busca por nome na listagem
- Desativação de paciente (mantém histórico)
- Exclusão permanente (só permitida se o paciente tiver zero sessões presentes)

### Prontuário
Cada paciente tem um prontuário narrativo com seções editáveis individualmente:
- Eixo dominante
- Resumo do material clínico
- Hipóteses clínicas
- Intervenções e manejo
- Contrato terapêutico

### Sessões
- Registro de sessões avulsas ou recorrentes
- Recorrência semanal ou quinzenal (a cada 2 semanas), com seleção de dia da semana e data limite
- Preview em tempo real das datas que serão criadas
- Horários em horas cheias (07h às 20h)
- Duração fixa de 45 minutos
- Status de presença: Presente, Falta, Cancelado, Aguardando
- Campo de anotações clínicas por sessão (texto livre)
- Validação de conflito de horário: não permite duas sessões no mesmo dia e hora
- Linha do tempo cronológica por paciente com contadores de presenças e faltas
- Edição e exclusão de sessões

### Agenda
- Listagem geral de todas as sessões com filtro por data
- Edição rápida de qualquer sessão

### Dashboard (Início)
- Métricas rápidas: pacientes ativos, sessões do dia, recebido no mês, pendente
- Sessões de hoje com acesso rápido para edição
- Sessões de amanhã para planejamento do dia seguinte

### Financeiro
- Registro de pagamentos por paciente (avulso ou mensal)
- Formas de pagamento: Pix, Dinheiro, Cartão de crédito, Cartão de débito, Transferência
- Status: Pago ou Pendente
- Edição e exclusão de pagamentos
- Visão consolidada por paciente (total pago, pendente, acumulado)
- Visão geral de todos os pagamentos

### Lembrete por e-mail
- Botão "Enviar lembrete" no prontuário de cada paciente
- Busca automaticamente a próxima sessão futura do paciente
- Envia e-mail com data e horário da sessão via conta Gmail
- Configurado via arquivo `.env` (ver instruções abaixo)
- Para personalizar o texto do e-mail, editar o trecho marcado no `app.py`

---

## Como instalar

### 1. Instalar o Python
Baixe em [python.org/downloads](https://www.python.org/downloads/) e instale normalmente. As versões recentes já configuram o PATH automaticamente.

### 2. Extrair o projeto
Extraia o ZIP em qualquer pasta do computador.

### 3. Configurar o e-mail (para envio de lembretes)

Crie um arquivo chamado `.env` dentro da pasta `consultorio` com o seguinte conteúdo:

```
EMAIL_REMETENTE=seu.email@gmail.com
EMAIL_SENHA_APP=xxxx xxxx xxxx xxxx
```

**Como criar o arquivo `.env` no Windows:**
1. Abrir o Bloco de Notas
2. Digitar o conteúdo acima com seus dados reais
3. Ir em Arquivo → Salvar como
4. Em "Nome do arquivo" digitar: `.env`
5. Em "Tipo" selecionar **Todos os arquivos (*.*)**
6. Salvar dentro da pasta `consultorio`

**Como gerar a senha de app no Gmail:**
1. Acesse sua conta Google → Segurança
2. Ative a verificação em duas etapas (se ainda não estiver ativa)
3. Vá em Segurança → Senhas de app
4. Crie uma senha para "Outro aplicativo" com o nome "Consultório"
5. Cole a senha gerada (16 dígitos) no campo `EMAIL_SENHA_APP`

> O arquivo `.env` fica apenas no seu computador e nunca deve ser compartilhado ou enviado ao GitHub.

**Para personalizar o texto do e-mail:**
Abra o `app.py` em qualquer editor de texto e localize o trecho:
```python
assunto = f"Lembrete de sessao - {data_fmt}"
corpo = (
    f"Ola, {p['nome'].split()[0]}!\n\n"
    ...
)
```
Edite livremente. As variáveis `{data_fmt}` e `{proxima['hora']}` são preenchidas automaticamente.

### 4. Iniciar o sistema
Clique duas vezes no arquivo `iniciar.bat`. O navegador abrirá automaticamente.

> Mantenha a janela do terminal aberta enquanto estiver usando o sistema. Para encerrar, feche essa janela.

---

## Backup

Todo o conteúdo (pacientes, sessões, prontuários e pagamentos) fica no arquivo `consultorio.db`.

- **Fazer backup:** copiar o `consultorio.db` para um pen drive ou Google Drive
- **Restaurar:** colar o `consultorio.db` de volta na pasta e iniciar normalmente
- **Se deletar o .db:** o sistema cria um banco novo e vazio automaticamente

Recomenda-se fazer backup semanalmente.

---

## Estrutura do projeto

```
consultorio/
├── app.py                  # Backend Flask — rotas da API e lógica de e-mail
├── consultorio.db          # Banco de dados SQLite (criado automaticamente)
├── iniciar.bat             # Script de inicialização para Windows
├── requirements.txt        # Dependências Python (flask, python-dotenv)
├── .env                    # Configurações locais com senha (não vai ao GitHub)
├── .env.exemplo            # Modelo do arquivo .env
├── .gitignore              # Arquivos ignorados pelo Git
├── README.md               # Este arquivo
├── templates/
│   └── index.html          # Interface principal (HTML + estrutura dos modais)
└── static/
    ├── css/style.css       # Estilos visuais
    └── js/app.js           # Lógica do frontend (navegação, modais, chamadas à API)
```

---

## Tecnologias

- **Backend:** Python 3 + Flask
- **Banco de dados:** SQLite (arquivo único, sem servidor)
- **Frontend:** HTML, CSS e JavaScript puro (sem frameworks)
- **E-mail:** smtplib via Gmail SMTP SSL

---

## Expansões futuras planejadas

- Envio automático de lembretes (hoje é manual via botão)
- Acesso remoto via Tailscale (hoje só funciona no computador local)
- Sincronização com Google Agenda
- Link de Google Meet automático nas sessões online
- Template de e-mail editável dentro do próprio sistema

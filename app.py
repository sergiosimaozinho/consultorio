from flask import Flask, jsonify, request, render_template
import sqlite3, os, smtplib
from datetime import datetime
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv

load_dotenv()
EMAIL_REMETENTE = os.getenv('EMAIL_REMETENTE', '')
EMAIL_SENHA_APP  = os.getenv('EMAIL_SENHA_APP', '')

app = Flask(__name__)
DB = os.path.join(os.path.dirname(__file__), 'consultorio.db')

def get_db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.executescript('''
        CREATE TABLE IF NOT EXISTS pacientes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            cpf TEXT UNIQUE,
            data_nascimento TEXT,
            idade INTEGER,
            email TEXT,
            telefone TEXT,
            horario_inicio TEXT,
            frequencia TEXT,
            valor_sessao REAL CHECK(valor_sessao IS NULL OR valor_sessao >= 0),
            modalidade TEXT DEFAULT 'Online',
            modelo_cobranca TEXT DEFAULT 'mensal',
            emerg_nome TEXT DEFAULT '',
            emerg_tel TEXT DEFAULT '',
            psiq_nome TEXT DEFAULT '',
            psiq_tel TEXT DEFAULT '',
            status TEXT DEFAULT 'ativo',
            criado_em TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS prontuario (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            paciente_id INTEGER UNIQUE,
            eixo_dominante TEXT DEFAULT '',
            resumo_clinico TEXT DEFAULT '',
            hipoteses TEXT DEFAULT '',
            intervencoes TEXT DEFAULT '',
            contrato TEXT DEFAULT '',
            FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
        );

        CREATE TABLE IF NOT EXISTS sessoes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            paciente_id INTEGER,
            data TEXT NOT NULL,
            hora TEXT,
            duracao TEXT DEFAULT '50 min',
            presenca TEXT DEFAULT 'presente',
            anotacao TEXT DEFAULT '',
            criado_em TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
        );

        CREATE TABLE IF NOT EXISTS pagamentos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            paciente_id INTEGER,
            data TEXT NOT NULL,
            num_sessoes INTEGER DEFAULT 1,
            valor REAL,
            forma TEXT DEFAULT 'Pix',
            status TEXT DEFAULT 'pago',
            criado_em TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
        );
    ''')
    conn.commit()
    # Migrações automáticas de colunas novas
    cols = [r[1] for r in conn.execute("PRAGMA table_info(pacientes)").fetchall()]
    novos = [('cpf','TEXT'),('data_nascimento','TEXT'),('emerg_nome',"TEXT DEFAULT ''"),('emerg_tel',"TEXT DEFAULT ''"),('psiq_nome',"TEXT DEFAULT ''"),('psiq_tel',"TEXT DEFAULT ''")]
    for col, defval in novos:
        if col not in cols:
            conn.execute(f"ALTER TABLE pacientes ADD COLUMN {col} {defval}")
    conn.commit()
    conn.close()

def limpar_cpf(cpf):
    return ''.join(c for c in (cpf or '') if c.isdigit())

def validar_cpf(cpf):
    c = limpar_cpf(cpf)
    return len(c) == 11

@app.route('/')
def index():
    return render_template('index.html')

# ---------- PACIENTES ----------
@app.route('/api/pacientes', methods=['GET'])
def listar_pacientes():
    conn = get_db()
    rows = conn.execute('SELECT * FROM pacientes ORDER BY nome').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/pacientes', methods=['POST'])
def criar_paciente():
    d = request.json
    cpf = limpar_cpf(d.get('cpf',''))
    if cpf and not validar_cpf(cpf):
        return jsonify({'erro': 'CPF inválido. Informe os 11 dígitos.'}), 400
    valor = d.get('valor_sessao')
    if valor is not None and float(valor) < 0:
        return jsonify({'erro': 'O valor da sessão não pode ser negativo.'}), 400
    conn = get_db()
    if cpf:
        existe = conn.execute('SELECT id FROM pacientes WHERE cpf=?', (cpf,)).fetchone()
        if existe:
            conn.close()
            return jsonify({'erro': 'Já existe um paciente cadastrado com esse CPF.'}), 409
    try:
        cur = conn.execute('''
            INSERT INTO pacientes (nome, cpf, data_nascimento, idade, email, telefone, horario_inicio, frequencia, valor_sessao, modalidade, modelo_cobranca, emerg_nome, emerg_tel, psiq_nome, psiq_tel)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        ''', (d['nome'], cpf or None, d.get('data_nascimento'), d.get('idade'), d.get('email'), d.get('telefone'),
              d.get('horario_inicio'), d.get('frequencia'), valor,
              d.get('modalidade','Online'), d.get('modelo_cobranca','mensal'),
              d.get('emerg_nome',''), d.get('emerg_tel',''), d.get('psiq_nome',''), d.get('psiq_tel','')))
        pid = cur.lastrowid
        conn.execute('INSERT INTO prontuario (paciente_id) VALUES (?)', (pid,))
        conn.commit()
    except Exception as e:
        conn.close()
        return jsonify({'erro': str(e)}), 400
    conn.close()
    return jsonify({'id': pid}), 201

@app.route('/api/pacientes/<int:pid>', methods=['GET'])
def get_paciente(pid):
    conn = get_db()
    p = conn.execute('SELECT * FROM pacientes WHERE id=?', (pid,)).fetchone()
    pr = conn.execute('SELECT * FROM prontuario WHERE paciente_id=?', (pid,)).fetchone()
    conn.close()
    if not p:
        return jsonify({'erro': 'não encontrado'}), 404
    data = dict(p)
    data['prontuario'] = dict(pr) if pr else {}
    return jsonify(data)

@app.route('/api/pacientes/<int:pid>', methods=['PUT'])
def atualizar_paciente(pid):
    d = request.json
    cpf = limpar_cpf(d.get('cpf',''))
    if cpf and not validar_cpf(cpf):
        return jsonify({'erro': 'CPF inválido. Informe os 11 dígitos.'}), 400
    valor = d.get('valor_sessao')
    if valor is not None and float(valor) < 0:
        return jsonify({'erro': 'O valor da sessão não pode ser negativo.'}), 400
    conn = get_db()
    if cpf:
        existe = conn.execute('SELECT id FROM pacientes WHERE cpf=? AND id!=?', (cpf, pid)).fetchone()
        if existe:
            conn.close()
            return jsonify({'erro': 'Já existe outro paciente cadastrado com esse CPF.'}), 409
    try:
        conn.execute('''
            UPDATE pacientes SET nome=?, cpf=?, data_nascimento=?, idade=?, email=?, telefone=?,
            horario_inicio=?, frequencia=?, valor_sessao=?, modalidade=?, modelo_cobranca=?,
            emerg_nome=?, emerg_tel=?, psiq_nome=?, psiq_tel=?, status=?
            WHERE id=?
        ''', (d['nome'], cpf or None, d.get('data_nascimento'), d.get('idade'), d.get('email'), d.get('telefone'),
              d.get('horario_inicio'), d.get('frequencia'), valor,
              d.get('modalidade','Online'), d.get('modelo_cobranca','mensal'),
              d.get('emerg_nome',''), d.get('emerg_tel',''), d.get('psiq_nome',''), d.get('psiq_tel',''),
              d.get('status','ativo'), pid))
        conn.commit()
    except Exception as e:
        conn.close()
        return jsonify({'erro': str(e)}), 400
    conn.close()
    return jsonify({'ok': True})

@app.route('/api/pacientes/<int:pid>/desativar', methods=['POST'])
def desativar_paciente(pid):
    conn = get_db()
    conn.execute("UPDATE pacientes SET status='inativo' WHERE id=?", (pid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})

# ---------- PRONTUÁRIO ----------
@app.route('/api/prontuario/<int:pid>', methods=['PUT'])
def salvar_prontuario(pid):
    d = request.json
    conn = get_db()
    conn.execute('''
        INSERT INTO prontuario (paciente_id, eixo_dominante, resumo_clinico, hipoteses, intervencoes, contrato)
        VALUES (?,?,?,?,?,?)
        ON CONFLICT(paciente_id) DO UPDATE SET
        eixo_dominante=excluded.eixo_dominante,
        resumo_clinico=excluded.resumo_clinico,
        hipoteses=excluded.hipoteses,
        intervencoes=excluded.intervencoes,
        contrato=excluded.contrato
    ''', (pid, d.get('eixo_dominante',''), d.get('resumo_clinico',''),
          d.get('hipoteses',''), d.get('intervencoes',''), d.get('contrato','')))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})

# ---------- SESSÕES ----------
@app.route('/api/sessoes/<int:pid>', methods=['GET'])
def listar_sessoes(pid):
    conn = get_db()
    rows = conn.execute('SELECT * FROM sessoes WHERE paciente_id=? ORDER BY data DESC, hora DESC', (pid,)).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/sessoes', methods=['POST'])
def criar_sessao():
    d = request.json
    conn = get_db()
    # Verificar duplicidade de horário (ignora sessões canceladas)
    hora = d.get('hora','')
    data = d['data']
    if hora:
        conflito = conn.execute('''
            SELECT s.id, p.nome FROM sessoes s
            JOIN pacientes p ON s.paciente_id = p.id
            WHERE s.data=? AND s.hora=? AND s.presenca NOT IN ('cancelado', 'remarcado')
        ''', (data, hora)).fetchone()
        if conflito:
            conn.close()
            return jsonify({'erro': f'Já existe uma sessão marcada neste dia e horário ({hora}) para {conflito[1]}.'}), 409
    cur = conn.execute('''
        INSERT INTO sessoes (paciente_id, data, hora, duracao, presenca, anotacao)
        VALUES (?,?,?,?,?,?)
    ''', (d['paciente_id'], data, hora, d.get('duracao','45 min'),
          d.get('presenca','presente'), d.get('anotacao','')))
    conn.commit()
    sid = cur.lastrowid
    conn.close()
    return jsonify({'id': sid}), 201

@app.route('/api/sessoes/<int:sid>', methods=['PUT'])
def atualizar_sessao(sid):
    d = request.json
    conn = get_db()
    conn.execute('''
        UPDATE sessoes SET data=?, hora=?, duracao=?, presenca=?, anotacao=? WHERE id=?
    ''', (d['data'], d.get('hora',''), d.get('duracao','50 min'),
          d.get('presenca','presente'), d.get('anotacao',''), sid))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})

@app.route('/api/sessoes/<int:sid>', methods=['DELETE'])
def deletar_sessao(sid):
    conn = get_db()
    conn.execute('DELETE FROM sessoes WHERE id=?', (sid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})

@app.route('/api/agenda', methods=['GET'])
def agenda_semana():
    conn = get_db()
    rows = conn.execute('''
        SELECT s.*, p.nome as paciente_nome
        FROM sessoes s JOIN pacientes p ON s.paciente_id = p.id
        ORDER BY s.data, s.hora
    ''').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

# ---------- PAGAMENTOS ----------
@app.route('/api/pagamentos/<int:pid>', methods=['GET'])
def listar_pagamentos(pid):
    conn = get_db()
    rows = conn.execute('SELECT * FROM pagamentos WHERE paciente_id=? ORDER BY data DESC', (pid,)).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/pagamentos', methods=['POST'])
def criar_pagamento():
    d = request.json
    conn = get_db()
    cur = conn.execute('''
        INSERT INTO pagamentos (paciente_id, data, num_sessoes, valor, forma, status)
        VALUES (?,?,?,?,?,?)
    ''', (d['paciente_id'], d['data'], d.get('num_sessoes',1),
          d['valor'], d.get('forma','Pix'), d.get('status','pago')))
    conn.commit()
    pid = cur.lastrowid
    conn.close()
    return jsonify({'id': pid}), 201

@app.route('/api/dashboard', methods=['GET'])
def dashboard():
    conn = get_db()
    total_pacientes = conn.execute("SELECT COUNT(*) FROM pacientes WHERE status='ativo'").fetchone()[0]
    hoje = datetime.now().strftime('%Y-%m-%d')
    mes_atual = datetime.now().strftime('%Y-%m')
    sessoes_hoje = conn.execute(
        "SELECT s.*, p.nome as paciente_nome FROM sessoes s JOIN pacientes p ON s.paciente_id=p.id WHERE s.data=? ORDER BY s.hora",
        (hoje,)).fetchall()
    recebido_mes = conn.execute(
        "SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE status='pago' AND data LIKE ?",
        (mes_atual+'%',)).fetchone()[0]
    pendente = conn.execute(
        "SELECT COALESCE(SUM(valor),0) FROM pagamentos WHERE status='pendente'").fetchone()[0]
    conn.close()
    return jsonify({
        'total_pacientes': total_pacientes,
        'sessoes_hoje': [dict(r) for r in sessoes_hoje],
        'recebido_mes': recebido_mes,
        'pendente': pendente
    })

# ---------- PAGAMENTOS EDIT/DELETE ----------
@app.route('/api/pagamentos/todos', methods=['GET'])
def todos_pagamentos():
    conn = get_db()
    rows = conn.execute('''
        SELECT pg.*, p.nome as paciente_nome
        FROM pagamentos pg JOIN pacientes p ON pg.paciente_id=p.id
        ORDER BY pg.data DESC
    ''').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/pagamentos/<int:pgid>/editar', methods=['PUT'])
def editar_pagamento(pgid):
    d = request.json
    conn = get_db()
    conn.execute('''
        UPDATE pagamentos SET data=?, num_sessoes=?, valor=?, forma=?, status=? WHERE id=?
    ''', (d['data'], d.get('num_sessoes',1), d['valor'], d.get('forma','Pix'), d.get('status','pago'), pgid))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})

@app.route('/api/pagamentos/<int:pgid>/deletar', methods=['DELETE'])
def deletar_pagamento(pgid):
    conn = get_db()
    conn.execute('DELETE FROM pagamentos WHERE id=?', (pgid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})

# ---------- DELETAR PACIENTE ----------
@app.route('/api/pacientes/<int:pid>/deletar', methods=['DELETE'])
def deletar_paciente(pid):
    conn = get_db()
    total_presencas = conn.execute(
        "SELECT COUNT(*) FROM sessoes WHERE paciente_id=? AND presenca='presente'", (pid,)
    ).fetchone()[0]
    if total_presencas > 0:
        conn.close()
        return jsonify({'erro': f'Não é possível excluir: paciente tem {total_presencas} sessão(ões) registrada(s).'}), 400
    conn.execute('DELETE FROM sessoes WHERE paciente_id=?', (pid,))
    conn.execute('DELETE FROM prontuario WHERE paciente_id=?', (pid,))
    conn.execute('DELETE FROM pagamentos WHERE paciente_id=?', (pid,))
    conn.execute('DELETE FROM pacientes WHERE id=?', (pid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


# ---------- E-MAIL ----------
def enviar_email(destinatario, assunto, corpo):
    if not EMAIL_REMETENTE or not EMAIL_SENHA_APP:
        return False, 'E-mail nao configurado. Crie o arquivo .env com EMAIL_REMETENTE e EMAIL_SENHA_APP.'
    try:
        msg = MIMEMultipart('alternative')
        msg['Subject'] = assunto
        msg['From']    = EMAIL_REMETENTE
        msg['To']      = destinatario
        msg.attach(MIMEText(corpo, 'plain', 'utf-8'))
        with smtplib.SMTP_SSL('smtp.gmail.com', 465) as smtp:
            smtp.login(EMAIL_REMETENTE, EMAIL_SENHA_APP)
            smtp.sendmail(EMAIL_REMETENTE, destinatario, msg.as_string())
        return True, 'E-mail enviado com sucesso!'
    except smtplib.SMTPAuthenticationError:
        return False, 'Erro de autenticacao. Verifique o e-mail e a senha de app no arquivo .env'
    except Exception as e:
        return False, f'Erro ao enviar e-mail: {str(e)}'

@app.route('/api/lembrete/<int:pid>', methods=['POST'])
def enviar_lembrete(pid):
    conn = get_db()
    p = conn.execute('SELECT * FROM pacientes WHERE id=?', (pid,)).fetchone()
    if not p:
        conn.close()
        return jsonify({'erro': 'Paciente nao encontrado.'}), 404
    p = dict(p)
    hoje = datetime.now().strftime('%Y-%m-%d')
    proxima = conn.execute(
        "SELECT * FROM sessoes WHERE paciente_id=? AND data >= ? AND presenca != 'cancelado' ORDER BY data, hora LIMIT 1",
        (pid, hoje)
    ).fetchone()
    conn.close()
    if not p.get('email'):
        return jsonify({'erro': 'Paciente sem e-mail cadastrado.'}), 400
    if not proxima:
        return jsonify({'erro': 'Nenhuma sessao futura encontrada para este paciente.'}), 400
    proxima = dict(proxima)
    dp = proxima['data'].split('-')
    data_fmt = f"{dp[2]}/{dp[1]}/{dp[0]}"
    assunto = f"Lembrete de sessao - {data_fmt}"
    corpo = (
        f"Ola, {p['nome'].split()[0]}!\n\n"
        f"Lembrando que sua sessao esta agendada para:\n"
        f"Data: {data_fmt}\n"
        f"Horario: {proxima['hora'] or ''}\n\n"
        f"Qualquer duvida, entre em contato.\n\n"
        f"Ate la!"
    )
    ok, msg = enviar_email(p['email'], assunto, corpo)
    if ok:
        return jsonify({'ok': True, 'mensagem': msg})
    return jsonify({'erro': msg}), 500

if __name__ == '__main__':
    init_db()
    print('\n✓ Sistema iniciado! Acesse: http://localhost:5000\n')
    app.run(debug=False, port=5000)

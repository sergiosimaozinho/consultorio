// ─── UTILITÁRIOS ───────────────────────────────────────────────
const $ = id => document.getElementById(id);
const api = async (url, method='GET', body=null) => {
  const opts = { method, headers: {'Content-Type':'application/json'} };
  if(body) opts.body = JSON.stringify(body);
  const r = await fetch(url, opts);
  return r.json();
};

function initials(nome) {
  return (nome||'').split(' ').filter(Boolean).slice(0,2).map(p=>p[0].toUpperCase()).join('');
}
function fmtData(str) {
  if(!str) return '';
  const [y,m,d] = str.split('-');
  return `${d}/${m}/${y}`;
}
function fmtMoeda(v) { return 'R$ ' + Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:0}); }
function badgePresenca(p) {
  const map = {presente:['badge-green','Presente'],falta:['badge-red','Falta'],cancelado:['badge-gray','Cancelado'],remarcado:['badge-purple','Remarcado']};
  const [cls,txt] = map[p]||['badge-gray',p];
  return `<span class="badge ${cls}">${txt}</span>`;
}
function badgeStatus(s) {
  return s==='pago' ? '<span class="badge badge-green">Pago</span>' : '<span class="badge badge-amber">Pendente</span>';
}

// ─── CALENDÁRIO PERSONALIZADO ──────────────────────────────────
const calState = {};
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const DIAS_SEMANA = ['D','S','T','Q','Q','S','S'];

function abrirCalendario(id) {
  const hidden = $('p-'+id);
  const hoje = new Date();
  const val = hidden.value ? new Date(hidden.value+'T12:00:00') : hoje;
  calState[id] = { mes: val.getMonth(), ano: val.getFullYear() };
  renderCalendario(id);
  $('cal-'+id).style.display = 'block';
  $('overlay-'+id).classList.add('open');
}

function fecharCalendario(id) {
  $('cal-'+id).style.display = 'none';
  $('overlay-'+id).classList.remove('open');
}

function renderCalendario(id) {
  const { mes, ano } = calState[id];
  const hoje = new Date();
  const selecionado = $('p-'+id).value;
  const cal = $('cal-'+id);
  const optMeses = MESES.map((m,i)=>`<option value="${i}" ${i===mes?'selected':''}>${m}</option>`).join('');
  const anoAtual = hoje.getFullYear();
  let optAnos = '';
  for(let a = anoAtual; a >= anoAtual-100; a--) {
    optAnos += `<option value="${a}" ${a===ano?'selected':''}>${a}</option>`;
  }
  const primeiroDia = new Date(ano, mes, 1).getDay();
  const diasNoMes = new Date(ano, mes+1, 0).getDate();
  const diasMesAnterior = new Date(ano, mes, 0).getDate();
  let diasHTML = DIAS_SEMANA.map(d=>`<div class="cal-dow">${d}</div>`).join('');
  for(let i = primeiroDia-1; i >= 0; i--) {
    diasHTML += `<button class="cal-day other-month" disabled>${diasMesAnterior-i}</button>`;
  }
  for(let d = 1; d <= diasNoMes; d++) {
    const dataStr = `${ano}-${String(mes+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isHoje = dataStr === hoje.toISOString().split('T')[0];
    const isSel = dataStr === selecionado;
    diasHTML += `<button class="cal-day${isHoje?' today':''}${isSel?' selected':''}" onclick="selecionarData('${id}','${dataStr}')">${d}</button>`;
  }
  const total = primeiroDia + diasNoMes;
  const resto = total % 7 === 0 ? 0 : 7 - (total % 7);
  for(let d = 1; d <= resto; d++) {
    diasHTML += `<button class="cal-day other-month" disabled>${d}</button>`;
  }
  cal.innerHTML = `
    <div class="cal-header">
      <button class="cal-nav" onclick="navegarCal('${id}',-1)">&#8249;</button>
      <div class="cal-selects">
        <select onchange="mudarMes('${id}',this.value)">${optMeses}</select>
        <select onchange="mudarAno('${id}',this.value)">${optAnos}</select>
      </div>
      <button class="cal-nav" onclick="navegarCal('${id}',1)">&#8250;</button>
    </div>
    <div class="cal-grid">${diasHTML}</div>
  `;
  cal.style.display = 'block';
}

function navegarCal(id, dir) {
  calState[id].mes += dir;
  if(calState[id].mes > 11){ calState[id].mes=0; calState[id].ano++; }
  if(calState[id].mes < 0){ calState[id].mes=11; calState[id].ano--; }
  renderCalendario(id);
}

function mudarMes(id, mes) { calState[id].mes = parseInt(mes); renderCalendario(id); }
function mudarAno(id, ano) { calState[id].ano = parseInt(ano); renderCalendario(id); }

function selecionarData(id, dataStr) {
  $('p-'+id).value = dataStr;
  const [y,m,d] = dataStr.split('-');
  $('p-'+id+'-display').value = `${d}/${m}/${y}`;
  fecharCalendario(id);
  if(id==='nasc') calcularIdade();
}

// ─── HORÁRIOS ──────────────────────────────────────────────────
// Gera horários de 15 em 15 minutos
function gerarHorarios() {
  const h = [];
  for(let hh=7;hh<=20;hh++) {
    h.push(`${String(hh).padStart(2,'0')}:00`);
  }
  return h;
}
function popularSelects() {
  const horarios = gerarHorarios();
  ['p-horario','s-hora'].forEach(id => {
    const sel = $(id);
    if(!sel) return;
    sel.innerHTML = horarios.map(h=>`<option value="${h}">${h}</option>`).join('');
  });
}

// ─── NAVEGAÇÃO ─────────────────────────────────────────────────
let paginaAtual = 'dashboard';

function showPage(id) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const pageEl = $('page-'+id);
  if(pageEl) pageEl.classList.add('active');
  const nav = document.querySelector(`[data-page="${id}"]`);
  if(nav) nav.classList.add('active');
  paginaAtual = id;
  if(id==='dashboard') carregarDashboard();
  if(id==='agenda') carregarAgenda();
  if(id==='pacientes') carregarPacientes();
  if(id==='financeiro') carregarFinanceiroGeral();
}

function showTab(id, el) {
  document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  $(id).classList.add('active');
  el.classList.add('active');
}

// ─── MODAIS ────────────────────────────────────────────────────
function abrirModal(id) { $(id).classList.add('open'); }
function fecharModal(id) { $(id).classList.remove('open'); }

document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', e => { if(e.target===m) m.classList.remove('open'); });
});

// ─── DASHBOARD ─────────────────────────────────────────────────
async function carregarDashboard() {
  const hoje = new Date();
  const amanha = new Date(hoje); amanha.setDate(amanha.getDate()+1);
  const fmtISO = d => d.toISOString().split('T')[0];
  $('data-hoje').textContent = hoje.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  const d = await api('/api/dashboard');
  const todasSessoes = await api('/api/agenda');
  const sessAmanha = todasSessoes.filter(s=>s.data===fmtISO(amanha));
  $('metrics').innerHTML = `
    <div class="metric-card"><div class="lbl">Pacientes ativos</div><div class="val">${d.total_pacientes}</div></div>
    <div class="metric-card"><div class="lbl">Sessões hoje</div><div class="val">${d.sessoes_hoje.length}</div></div>
    <div class="metric-card"><div class="lbl">Recebido este mês</div><div class="val">${fmtMoeda(d.recebido_mes)}</div></div>
    <div class="metric-card"><div class="lbl">Pendente</div><div class="val" style="color:var(--red)">${fmtMoeda(d.pendente)}</div></div>
  `;
  const rowsSessao = s => `
    <tr>
      <td style="font-weight:500">${s.hora||'—'}</td>
      <td><div class="patient-info"><div class="avatar">${initials(s.paciente_nome)}</div><span>${s.paciente_nome}</span></div></td>
      <td>${s.duracao||'—'}</td>
      <td>${badgePresenca(s.presenca)}</td>
      <td><button class="action-btn" onclick="abrirSessaoParaEditar(${s.id})">&#9998;</button></td>
    </tr>`;
  $('sessoes-hoje').innerHTML = d.sessoes_hoje.length
    ? d.sessoes_hoje.map(rowsSessao).join('')
    : '<tr><td colspan="5"><div class="empty-state"><p>Nenhuma sessão hoje.</p></div></td></tr>';
  $('sessoes-amanha').innerHTML = sessAmanha.length
    ? sessAmanha.map(rowsSessao).join('')
    : '<tr><td colspan="5"><div class="empty-state"><p>Nenhuma sessão amanhã.</p></div></td></tr>';
}

// ─── AGENDA ────────────────────────────────────────────────────
async function carregarAgenda() {
  const rows = await api('/api/agenda');
  $('agenda-tbody').innerHTML = rows.length ? rows.map(s=>`
    <tr>
      <td>${fmtData(s.data)}</td>
      <td style="font-weight:500">${s.hora||'—'}</td>
      <td><div class="patient-info"><div class="avatar">${initials(s.paciente_nome)}</div><span>${s.paciente_nome}</span></div></td>
      <td>${s.duracao||'—'}</td>
      <td>${badgePresenca(s.presenca)}</td>
      <td><button class="action-btn" onclick="abrirSessaoParaEditar(${s.id})">✏</button></td>
    </tr>
  `).join('') : '<tr><td colspan="6"><div class="empty-state"><p>Nenhuma sessão cadastrada.</p></div></td></tr>';
}

function abrirModalSessao() {
  $('s-id').value = '';
  $('s-paciente-id').value = '';
  $('s-data').value = new Date().toISOString().split('T')[0];
  $('s-anotacao').value = '';
  $('s-presenca').value = 'presente';
  $('s-recorrencia').value = 'nenhuma';
  $('bloco-recorrencia').style.display = 'none';
  $('preview-recorrencia').textContent = '';
  $('s-paciente-group').style.display = 'block';
  popularSelectPacientes('s-paciente');
  abrirModal('modal-sessao');
}

async function abrirSessaoParaEditar(sid) {
  const rows = await api('/api/agenda');
  const s = rows.find(x=>x.id===sid);
  if(!s) return;
  $('s-id').value = s.id;
  $('s-paciente-id').value = s.paciente_id;
  $('s-data').value = s.data;
  $('s-hora').value = s.hora;
  $('s-duracao').value = s.duracao;
  $('s-presenca').value = s.presenca;
  $('s-anotacao').value = s.anotacao||'';
  $('s-paciente-group').style.display = 'none';
  abrirModal('modal-sessao');
}

// ─── PACIENTES ─────────────────────────────────────────────────
let todosPacientes = [];

async function carregarPacientes() {
  todosPacientes = await api('/api/pacientes');
  renderPacientes(todosPacientes);
}

function fmtCPF(cpf) {
  if(!cpf || cpf.length!==11) return cpf||'—';
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');
}

function renderPacientes(lista) {
  $('pacientes-tbody').innerHTML = lista.length ? lista.map(p=>`
    <tr style="cursor:pointer" onclick="abrirProntuario(${p.id})">
      <td><div class="patient-info"><div class="avatar">${initials(p.nome)}</div><div>
        <div style="font-weight:500">${p.nome}</div>
        <div style="font-size:12px;color:var(--text2)">${p.email||''}</div>
      </div></div></td>
      <td>${calcIdadeExibir(p.data_nascimento, p.idade)}</td>
      <td style="font-size:12px">${fmtCPF(p.cpf)}</td>
      <td>${p.horario_inicio||'—'}</td>
      <td>${p.frequencia||'—'}</td>
      <td>${p.valor_sessao ? fmtMoeda(p.valor_sessao) : '—'}</td>
      <td>${p.status==='ativo'?'<span class="badge badge-green">Ativo</span>':'<span class="badge badge-gray">Inativo</span>'}</td>
      <td onclick="event.stopPropagation()">
        <button class="action-btn" onclick="editarPaciente(${p.id})" title="Editar">&#9998;</button>
        <button class="action-btn" onclick="desativarPaciente(${p.id})" title="Desativar">&#9940;</button>
        ${p.status==='inativo' ? `<button class="action-btn btn-del" onclick="deletarPaciente(${p.id})" title="Excluir permanentemente">&#128465;</button>` : ''}
      </td>
    </tr>
  `).join('') : '<tr><td colspan="8"><div class="empty-state"><p>Nenhum paciente cadastrado.</p></div></td></tr>';
}

function filtrarPacientes(val) {
  renderPacientes(todosPacientes.filter(p=>p.nome.toLowerCase().includes(val.toLowerCase())));
}

function calcIdadeExibir(nasc, idadeLegada) {
  if(nasc) {
    const hoje = new Date(), dn = new Date(nasc);
    let idade = hoje.getFullYear() - dn.getFullYear();
    if(hoje.getMonth() - dn.getMonth() < 0 || (hoje.getMonth() === dn.getMonth() && hoje.getDate() < dn.getDate())) idade--;
    return idade >= 0 ? idade + ' anos' : '—';
  }
  return idadeLegada ? idadeLegada + ' anos' : '—';
}

function toggleRecorrencia() {
  const val = $('s-recorrencia').value;
  const bloco = $('bloco-recorrencia');
  bloco.style.display = val === 'nenhuma' ? 'none' : 'block';
  // pré-selecionar dia da semana baseado na data escolhida
  const dataEl = $('s-data');
  if(dataEl.value) {
    const d = new Date(dataEl.value + 'T12:00:00');
    $('s-dia-semana').value = d.getDay();
  }
  atualizarPreviewRecorrencia();
}

function atualizarPreviewRecorrencia() {
  const tipo = $('s-recorrencia').value;
  const dataInicio = $('s-data').value;
  const dataFim = $('s-data-fim').value;
  // Sempre atualiza o dia da semana com base na data inicial atual
  if(dataInicio) {
    const d = new Date(dataInicio + 'T12:00:00');
    $('s-dia-semana').value = d.getDay();
  }
  const diaSemana = parseInt($('s-dia-semana').value);
  if(!dataInicio || !dataFim || tipo === 'nenhuma') {
    $('preview-recorrencia').textContent = '';
    return;
  }
  const datas = gerarDatasRecorrencia(dataInicio, dataFim, diaSemana, tipo);
  $('preview-recorrencia').textContent = datas.length > 0
    ? `${datas.length} sessao(oes) serao criadas: ${datas.slice(0,3).map(d=>fmtData(d)).join(', ')}${datas.length > 3 ? '...' : ''}`
    : 'Nenhuma data encontrada no periodo.';
}

function gerarDatasRecorrencia(dataInicio, dataFim, diaSemana, tipo) {
  const datas = [];
  const inicio = new Date(dataInicio + 'T12:00:00');
  const fim = new Date(dataFim + 'T12:00:00');
  const intervalo = tipo === 'quinzenal' ? 14 : 7;
  // Encontrar primeira ocorrência do dia da semana a partir da data início
  let atual = new Date(inicio);
  while(atual.getDay() !== diaSemana) {
    atual.setDate(atual.getDate() + 1);
  }
  while(atual <= fim) {
    datas.push(atual.toISOString().split('T')[0]);
    atual.setDate(atual.getDate() + intervalo);
  }
  return datas;
}

function calcularIdade() {
  const nasc = $('p-nasc').value;
  if(!nasc){ $('p-idade').value = ''; return; }
  const hoje = new Date();
  const dn = new Date(nasc);
  let idade = hoje.getFullYear() - dn.getFullYear();
  const m = hoje.getMonth() - dn.getMonth();
  if(m < 0 || (m === 0 && hoje.getDate() < dn.getDate())) idade--;
  $('p-idade').value = idade >= 0 ? idade + ' anos' : '';
}

function mascaraCPF(input) {
  let v = input.value.replace(/\D/g,'').slice(0,11);
  if(v.length > 9) v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/,'$1.$2.$3-$4');
  else if(v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{0,3})/,'$1.$2.$3');
  else if(v.length > 3) v = v.replace(/(\d{3})(\d{0,3})/,'$1.$2');
  input.value = v;
}

function abrirModalPaciente() {
  $('modal-paciente-titulo').textContent = 'Novo paciente';
  $('p-id').value = '';
  ['p-nome','p-cpf','p-nasc','p-nasc-display','p-idade','p-tel','p-email','p-valor','p-emerg-nome','p-emerg-tel','p-psiq-nome','p-psiq-tel'].forEach(id=>$(id).value='');
  $('p-freq').selectedIndex = 0;
  $('p-cobranca').selectedIndex = 0;
  abrirModal('modal-paciente');
}

async function editarPaciente(pid) {
  const p = await api(`/api/pacientes/${pid}`);
  $('modal-paciente-titulo').textContent = 'Editar paciente';
  $('p-id').value = p.id;
  $('p-nome').value = p.nome||'';
  $('p-nasc').value = p.data_nascimento||'';
  if(p.data_nascimento) {
    const [y,m,d] = p.data_nascimento.split('-');
    $('p-nasc-display').value = `${d}/${m}/${y}`;
    calcularIdade();
  } else {
    $('p-nasc-display').value = '';
    $('p-idade').value = p.idade ? p.idade+' anos' : '';
  }
  // Exibe CPF formatado se existir
  const cpf = p.cpf||'';
  if(cpf.length===11) {
    $('p-cpf').value = cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');
  } else {
    $('p-cpf').value = cpf;
  }
  $('p-idade').value = p.idade||'';
  $('p-tel').value = p.telefone||'';
  $('p-email').value = p.email||'';
  $('p-horario').value = p.horario_inicio||'09:00';
  $('p-freq').value = p.frequencia||'1× por semana';
  $('p-valor').value = p.valor_sessao||'';
  $('p-cobranca').value = p.modelo_cobranca||'mensal';
  $('p-emerg-nome').value = p.emerg_nome||'';
  $('p-emerg-tel').value = p.emerg_tel||'';
  $('p-psiq-nome').value = p.psiq_nome||'';
  $('p-psiq-tel').value = p.psiq_tel||'';
  abrirModal('modal-paciente');
}

async function salvarPaciente() {
  const nome = $('p-nome').value.trim();
  if(!nome){ alert('Informe o nome.'); return; }
  const valor = parseFloat($('p-valor').value);
  if($('p-valor').value !== '' && valor < 0){ alert('O valor da sessão não pode ser negativo.'); return; }
  const d = {
    nome, cpf: $('p-cpf').value,
    data_nascimento: $('p-nasc').value||null,
    idade: $('p-nasc').value ? null : ($('p-idade').value||null),
    email: $('p-email').value, telefone: $('p-tel').value,
    horario_inicio: $('p-horario').value,
    frequencia: $('p-freq').value,
    valor_sessao: $('p-valor').value !== '' ? valor : null,
    modelo_cobranca: $('p-cobranca').value,
    modalidade: 'Online', status: 'ativo',
    emerg_nome: $('p-emerg-nome').value,
    emerg_tel: $('p-emerg-tel').value,
    psiq_nome: $('p-psiq-nome').value,
    psiq_tel: $('p-psiq-tel').value
  };
  const pid = $('p-id').value;
  const res = pid
    ? await api(`/api/pacientes/${pid}`, 'PUT', d)
    : await api('/api/pacientes', 'POST', d);
  if(res.erro){ alert(res.erro); return; }
  fecharModal('modal-paciente');
  carregarPacientes();
}

async function deletarPaciente(pid) {
  if(!confirm('Tem certeza que deseja EXCLUIR este paciente? Esta ação não pode ser desfeita.')) return;
  const res = await api(`/api/pacientes/${pid}/deletar`, 'DELETE');
  if(res.erro){ alert(res.erro); return; }
  carregarPacientes();
}

async function desativarPaciente(pid) {
  if(confirm('Desativar este paciente?')) {
    await api(`/api/pacientes/${pid}/desativar`, 'POST');
    carregarPacientes();
  }
}

async function popularSelectPacientes(selId) {
  const lista = await api('/api/pacientes');
  $(selId).innerHTML = '<option value="">— selecionar —</option>' +
    lista.filter(p=>p.status==='ativo').map(p=>`<option value="${p.id}">${p.nome}</option>`).join('');
}

// ─── PRONTUÁRIO ────────────────────────────────────────────────
let pacienteAtual = null;
const secoesConfig = [
  {key:'eixo_dominante', label:'Eixo dominante'},
  {key:'resumo_clinico', label:'Resumo do material clínico'},
  {key:'hipoteses', label:'Hipóteses clínicas'},
  {key:'intervencoes', label:'Intervenções e manejo'},
  {key:'contrato', label:'Contrato terapêutico'},
];

async function abrirProntuario(pid) {
  pacienteAtual = await api(`/api/pacientes/${pid}`);
  showPage('prontuario');
  renderHeaderPaciente();
  renderSecoesProntuario();
  await carregarSessoesPaciente();
  await carregarFinanceiroPaciente();
}

function renderHeaderPaciente() {
  const p = pacienteAtual;
  $('prontuario-header').innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--border)">
      <div class="avatar" style="width:48px;height:48px;font-size:16px">${initials(p.nome)}</div>
      <div style="flex:1">
        <div class="patient-name">${p.nome}</div>
        <div style="font-size:13px;color:var(--text2)">
          ${p.status==='ativo'?'<span class="badge badge-green">Ativa</span>':'<span class="badge badge-gray">Inativa</span>'}
        </div>
      </div>
    </div>
    <div class="info-grid">
      <div class="info-item"><div class="lbl">Idade</div><div class="val">${p.idade ? p.idade+' anos' : '—'}</div></div>
      <div class="info-item"><div class="lbl">Início das sessões</div><div class="val">${p.horario_inicio||'—'}</div></div>
      <div class="info-item"><div class="lbl">Frequência</div><div class="val">${p.frequencia||'—'}</div></div>
      <div class="info-item"><div class="lbl">Valor/sessão</div><div class="val">${p.valor_sessao ? fmtMoeda(p.valor_sessao) : '—'}</div></div>
    </div>
  `;
}

function renderSecoesProntuario() {
  const pr = pacienteAtual.prontuario || {};
  $('secoes-prontuario').innerHTML = secoesConfig.map(s=>`
    <div class="doc-section" id="sec-${s.key}">
      <div class="doc-section-header" onclick="toggleSecao('${s.key}')">
        <div class="section-label">${s.label}</div>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="action-btn" onclick="event.stopPropagation();iniciarEdicao('${s.key}')" title="Editar">✏</button>
          <span id="chev-${s.key}" style="color:var(--text2);font-size:12px">▼</span>
        </div>
      </div>
      <div class="section-body" id="body-${s.key}">
        <div class="section-view ${pr[s.key]?'':'empty'}" id="view-${s.key}">${pr[s.key]||'Clique em ✏ para adicionar.'}</div>
        <div class="section-editor" id="editor-${s.key}">
          <textarea id="area-${s.key}" rows="6">${pr[s.key]||''}</textarea>
          <div class="edit-bar">
            <button class="btn btn-sm" onclick="cancelarEdicao('${s.key}')">Cancelar</button>
            <button class="btn btn-primary btn-sm" onclick="salvarSecao('${s.key}')">Salvar</button>
          </div>
        </div>
      </div>
    </div>
  `).join('');
}

function toggleSecao(key) {
  const body = $('body-'+key);
  const chev = $('chev-'+key);
  const hidden = body.style.display==='none';
  body.style.display = hidden?'block':'none';
  chev.textContent = hidden?'▼':'▶';
}

function iniciarEdicao(key) {
  $('view-'+key).style.display='none';
  $('editor-'+key).style.display='block';
  $('area-'+key).focus();
}

function cancelarEdicao(key) {
  $('view-'+key).style.display='block';
  $('editor-'+key).style.display='none';
}

async function salvarSecao(key) {
  const pr = pacienteAtual.prontuario || {};
  pr[key] = $('area-'+key).value;
  pacienteAtual.prontuario = pr;
  await api(`/api/prontuario/${pacienteAtual.id}`, 'PUT', pr);
  const view = $('view-'+key);
  view.textContent = pr[key]||'Clique em ✏ para adicionar.';
  view.className = 'section-view' + (pr[key]?'':' empty');
  cancelarEdicao(key);
}

// ─── SESSÕES DO PACIENTE ───────────────────────────────────────
let sessoesAtual = [];

async function carregarSessoesPaciente() {
  sessoesAtual = await api(`/api/sessoes/${pacienteAtual.id}`);
  renderTimelineSessoes();
}

function renderTimelineSessoes() {
  const pres = sessoesAtual.filter(s=>s.presenca==='presente').length;
  const faltas = sessoesAtual.filter(s=>s.presenca==='falta').length;
  $('stats-sessoes').innerHTML = `
    <div class="stat"><div class="s-lbl">Total de sessões</div><div class="s-val">${sessoesAtual.length}</div></div>
    <div class="stat"><div class="s-lbl">Presenças</div><div class="s-val" style="color:var(--green)">${pres}</div></div>
    <div class="stat"><div class="s-lbl">Faltas</div><div class="s-val" style="color:var(--red)">${faltas}</div></div>
  `;
  $('timeline-sessoes').innerHTML = sessoesAtual.length ? sessoesAtual.map(s=>`
    <div class="session-entry">
      <div class="session-dot ${s.presenca}"></div>
      <div class="session-card">
        <div class="session-header">
          <div>
            <div class="session-date">${fmtData(s.data)} · ${s.hora||''} · ${s.duracao||''}</div>
            <div style="margin-top:4px">${badgePresenca(s.presenca)}</div>
          </div>
          <div style="display:flex;gap:4px">
            <button class="action-btn" onclick="editarSessaoPaciente(${s.id})" title="Editar">✏</button>
            <button class="action-btn" onclick="deletarSessaoPaciente(${s.id})" title="Excluir">🗑</button>
          </div>
        </div>
        ${s.anotacao ? `<div class="session-note">${s.anotacao}</div>` : '<div class="session-note empty">Nenhuma anotação.</div>'}
      </div>
    </div>
  `).join('') : '<div class="empty-state"><p>Nenhuma sessão registrada.</p></div>';
}

function abrirModalSessaoPaciente() {
  $('s-id').value = '';
  $('s-paciente-id').value = pacienteAtual.id;
  $('s-data').value = new Date().toISOString().split('T')[0];
  $('s-hora').value = pacienteAtual.horario_inicio||'09:00';
  $('s-duracao').value = '50 min';
  $('s-presenca').value = 'presente';
  $('s-anotacao').value = '';
  $('s-paciente-group').style.display = 'none';
  abrirModal('modal-sessao');
}

async function editarSessaoPaciente(sid) {
  const s = sessoesAtual.find(x=>x.id===sid);
  if(!s) return;
  $('s-id').value = s.id;
  $('s-paciente-id').value = s.paciente_id;
  $('s-data').value = s.data;
  $('s-hora').value = s.hora;
  $('s-duracao').value = s.duracao;
  $('s-presenca').value = s.presenca;
  $('s-anotacao').value = s.anotacao||'';
  $('s-paciente-group').style.display = 'none';
  abrirModal('modal-sessao');
}

async function salvarSessao() {
  const sid = $('s-id').value;
  const pid = $('s-paciente-id').value || $('s-paciente').value;
  if(!pid){ alert('Selecione o paciente.'); return; }
  const data = $('s-data').value;
  if(!data){ alert('Informe a data.'); return; }

  const tipo = $('s-recorrencia') ? $('s-recorrencia').value : 'nenhuma';

  // Sessão com recorrência
  if(tipo !== 'nenhuma' && !sid) {
    const dataFim = $('s-data-fim').value;
    if(!dataFim){ alert('Informe a data limite da recorrência.'); return; }
    const diaSemana = parseInt($('s-dia-semana').value);
    const datas = gerarDatasRecorrencia(data, dataFim, diaSemana, tipo);
    if(datas.length === 0){ alert('Nenhuma data encontrada no período.'); return; }
    if(!confirm(`Serao criadas ${datas.length} sessao(oes). Confirmar?`)) return;
    const erros = [];
    for(const dt of datas) {
      const res = await api('/api/sessoes', 'POST', {
        paciente_id: parseInt(pid), data: dt,
        hora: $('s-hora').value,
        duracao: $('s-duracao').value,
        presenca: 'aguardando',
        anotacao: ''
      });
      if(res.erro) erros.push(`${fmtData(dt)}: ${res.erro}`);
    }
    if(erros.length > 0)
      alert(`Atencao: ${erros.length} sessao(oes) nao criadas por conflito de horario:\n\n${erros.join('\n')}`);
  } else {
    const d = {
      paciente_id: parseInt(pid), data,
      hora: $('s-hora').value,
      duracao: $('s-duracao').value,
      presenca: $('s-presenca').value,
      anotacao: $('s-anotacao').value
    };
    if(sid) {
      const res = await api(`/api/sessoes/${sid}`, 'PUT', d);
      if(res.erro){ alert(res.erro); return; }
    } else {
      const res = await api('/api/sessoes', 'POST', d);
      if(res.erro){ alert(res.erro); return; }
    }
  }

  fecharModal('modal-sessao');
  if(paginaAtual==='prontuario') await carregarSessoesPaciente();
  else carregarAgenda();
}

async function deletarSessaoPaciente(sid) {
  if(confirm('Excluir esta sessão?')) {
    await api(`/api/sessoes/${sid}`, 'DELETE');
    await carregarSessoesPaciente();
  }
}

// ─── FINANCEIRO PACIENTE ───────────────────────────────────────
async function carregarFinanceiroPaciente() {
  $('pg-paciente-id').value = pacienteAtual.id;
  $('pg-data').value = new Date().toISOString().split('T')[0];
  const rows = await api(`/api/pagamentos/${pacienteAtual.id}`);
  const pago = rows.filter(r=>r.status==='pago').reduce((a,r)=>a+r.valor,0);
  const pend = rows.filter(r=>r.status==='pendente').reduce((a,r)=>a+r.valor,0);
  const total = rows.reduce((a,r)=>a+r.valor,0);
  $('stats-financeiro').innerHTML = `
    <div class="stat"><div class="s-lbl">Total pago</div><div class="s-val">${fmtMoeda(pago)}</div></div>
    <div class="stat"><div class="s-lbl">Pendente</div><div class="s-val" style="color:var(--red)">${fmtMoeda(pend)}</div></div>
    <div class="stat"><div class="s-lbl">Acumulado</div><div class="s-val">${fmtMoeda(total)}</div></div>
  `;
  $('financeiro-paciente-tbody').innerHTML = rows.length ? rows.map(r=>`
    <tr>
      <td>${fmtData(r.data)}</td>
      <td>${r.num_sessoes} sessão(ões)</td>
      <td style="font-weight:500">${fmtMoeda(r.valor)}</td>
      <td>${r.forma}</td>
      <td>${badgeStatus(r.status)}</td>
      <td>
        <button class="action-btn" onclick="editarPagamento(${r.id},'${r.data}',${r.num_sessoes},${r.valor},'${r.forma}','${r.status}')" title="Editar">&#9998;</button>
        <button class="action-btn btn-del" onclick="deletarPagamento(${r.id})" title="Excluir">&#128465;</button>
      </td>
    </tr>
  `).join('') : '<tr><td colspan="6"><div class="empty-state"><p>Nenhum pagamento.</p></div></td></tr>';
}

function abrirModalPagamento() {
  abrirModal('modal-pagamento');
}

function abrirModalPagamento() {
  $('modal-pag-titulo').textContent = 'Registrar pagamento';
  $('pg-id').value = '';
  $('pg-data').value = new Date().toISOString().split('T')[0];
  $('pg-sessoes').value = '';
  $('pg-valor').value = '';
  $('pg-forma').selectedIndex = 0;
  $('pg-status').value = 'pago';
  abrirModal('modal-pagamento');
}

function editarPagamento(pgid, data, sessoes, valor, forma, status) {
  $('modal-pag-titulo').textContent = 'Editar pagamento';
  $('pg-id').value = pgid;
  $('pg-data').value = data;
  $('pg-sessoes').value = sessoes;
  $('pg-valor').value = valor;
  $('pg-forma').value = forma;
  $('pg-status').value = status;
  abrirModal('modal-pagamento');
}

async function salvarPagamento() {
  const pgid = $('pg-id').value;
  const pid = $('pg-paciente-id').value;
  const valor = $('pg-valor').value;
  const data = $('pg-data').value;
  if(!valor||!data){ alert('Preencha data e valor.'); return; }
  const body = {
    paciente_id: parseInt(pid), data,
    num_sessoes: parseInt($('pg-sessoes').value)||1,
    valor: parseFloat(valor),
    forma: $('pg-forma').value,
    status: $('pg-status').value
  };
  if(pgid) await api(`/api/pagamentos/${pgid}/editar`, 'PUT', body);
  else await api('/api/pagamentos', 'POST', body);
  fecharModal('modal-pagamento');
  await carregarFinanceiroPaciente();
}

async function deletarPagamento(pgid) {
  if(!confirm('Excluir este pagamento?')) return;
  await api(`/api/pagamentos/${pgid}/deletar`, 'DELETE');
  await carregarFinanceiroPaciente();
}

// ─── FINANCEIRO GERAL ──────────────────────────────────────────
async function carregarFinanceiroGeral() {
  const pacientes = await api('/api/pacientes');
  let todos = [];
  for(const p of pacientes) {
    const rows = await api(`/api/pagamentos/${p.id}`);
    rows.forEach(r=>todos.push({...r, paciente_nome: p.nome}));
  }
  todos.sort((a,b)=>b.data.localeCompare(a.data));
  const pago = todos.filter(r=>r.status==='pago').reduce((a,r)=>a+r.valor,0);
  const pend = todos.filter(r=>r.status==='pendente').reduce((a,r)=>a+r.valor,0);
  const total = todos.reduce((a,r)=>a+r.valor,0);
  $('metrics-financeiro').innerHTML = `
    <div class="metric-card"><div class="lbl">Total recebido</div><div class="val">${fmtMoeda(pago)}</div></div>
    <div class="metric-card"><div class="lbl">Pendente</div><div class="val" style="color:var(--red)">${fmtMoeda(pend)}</div></div>
    <div class="metric-card"><div class="lbl">Total acumulado</div><div class="val">${fmtMoeda(total)}</div></div>
    <div class="metric-card"><div class="lbl">Total de registros</div><div class="val">${todos.length}</div></div>
  `;
  $('financeiro-geral-tbody').innerHTML = todos.length ? todos.map(r=>`
    <tr>
      <td>${fmtData(r.data)}</td>
      <td><div class="patient-info"><div class="avatar">${initials(r.paciente_nome)}</div><span>${r.paciente_nome}</span></div></td>
      <td>${r.num_sessoes} sessão(ões)</td>
      <td style="font-weight:500">${fmtMoeda(r.valor)}</td>
      <td>${r.forma}</td>
      <td>${badgeStatus(r.status)}</td>
      <td>
        <button class="action-btn" onclick="editarPagamento(${r.id},'${r.data}',${r.num_sessoes},${r.valor},'${r.forma}','${r.status}')" title="Editar">&#9998;</button>
      </td>
    </tr>
  `).join('') : '<tr><td colspan="7"><div class="empty-state"><p>Nenhum pagamento registrado.</p></div></td></tr>';
}

// ─── LEMBRETE POR E-MAIL ────────────────────────────────────────
async function enviarLembrete() {
  if(!pacienteAtual){ alert('Nenhum paciente selecionado.'); return; }
  if(!pacienteAtual.email){ alert('Paciente sem e-mail cadastrado. Edite o cadastro e adicione um e-mail.'); return; }
  const btn = document.querySelector('#page-prontuario .page-header .btn:last-child');
  const textoOriginal = btn ? btn.innerHTML : '';
  if(btn) btn.textContent = 'Enviando...';
  const res = await api(`/api/lembrete/${pacienteAtual.id}`, 'POST');
  if(btn) btn.innerHTML = textoOriginal;
  if(res.ok) alert('Lembrete enviado com sucesso para ' + pacienteAtual.email + '!');
  else alert('Erro: ' + (res.erro || 'Nao foi possivel enviar. Verifique o arquivo .env'));
}

// ─── INICIALIZAÇÃO ─────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => showPage(btn.dataset.page));
});

popularSelects();
carregarDashboard();

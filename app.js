const storageKey = 'codeplay-maplab-projects-v1';
const state = {
  projects: [],
  currentProjectId: null,
  currentTool: 'select',
  lineDraftStart: null,
  dragPlayerId: null,
  dragPointerId: null,
};

const els = {
  projectList: document.getElementById('projectList'),
  newProjectBtn: document.getElementById('newProjectBtn'),
  saveProjectBtn: document.getElementById('saveProjectBtn'),
  exportProjectBtn: document.getElementById('exportProjectBtn'),
  importProjectInput: document.getElementById('importProjectInput'),
  newProjectDialog: document.getElementById('newProjectDialog'),
  newProjectForm: document.getElementById('newProjectForm'),
  projectNameInput: document.getElementById('projectNameInput'),
  mapImageInput: document.getElementById('mapImageInput'),
  mapUnitInput: document.getElementById('mapUnitInput'),
  boardWrap: document.getElementById('boardWrap'),
  mapImage: document.getElementById('mapImage'),
  overlaySvg: document.getElementById('overlaySvg'),
  playerLayer: document.getElementById('playerLayer'),
  boardEmptyState: document.getElementById('boardEmptyState'),
  currentProjectName: document.getElementById('currentProjectName'),
  projectMeta: document.getElementById('projectMeta'),
  analysisNotes: document.getElementById('analysisNotes'),
  presetSelect: document.getElementById('presetSelect'),
  applyPresetBtn: document.getElementById('applyPresetBtn'),
  togglePlayers: document.getElementById('togglePlayers'),
  toggleLines: document.getElementById('toggleLines'),
  toggleWeaks: document.getElementById('toggleWeaks'),
  clearLinesBtn: document.getElementById('clearLinesBtn'),
  clearWeaksBtn: document.getElementById('clearWeaksBtn'),
  resetPlayersBtn: document.getElementById('resetPlayersBtn'),
  chatLog: document.getElementById('chatLog'),
  chatInput: document.getElementById('chatInput'),
  sendChatBtn: document.getElementById('sendChatBtn'),
  clearChatBtn: document.getElementById('clearChatBtn'),
  customPrompt: document.getElementById('customPrompt'),
  savePromptBtn: document.getElementById('savePromptBtn'),
  toolButtons: Array.from(document.querySelectorAll('.tool')),
  playerTemplate: document.getElementById('playerTemplate'),
};

function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state.projects));
}

function loadState() {
  try {
    const raw = localStorage.getItem(storageKey);
    state.projects = raw ? JSON.parse(raw) : [];
    if (state.projects.length) state.currentProjectId = state.projects[0].id;
  } catch (error) {
    console.error('load error', error);
    state.projects = [];
  }
}

function currentProject() {
  return state.projects.find(p => p.id === state.currentProjectId) || null;
}

function renderProjectList() {
  els.projectList.innerHTML = '';
  if (!state.projects.length) {
    els.projectList.textContent = 'まだマップがありません';
    els.projectList.classList.add('empty');
    return;
  }
  els.projectList.classList.remove('empty');
  state.projects.forEach(project => {
    const item = document.createElement('div');
    item.className = `project-item ${project.id === state.currentProjectId ? 'active' : ''}`;
    item.innerHTML = `<strong>${escapeHtml(project.name)}</strong><small>${new Date(project.updatedAt).toLocaleString('ja-JP')}</small>`;
    item.addEventListener('click', () => {
      state.currentProjectId = project.id;
      renderAll();
    });
    els.projectList.appendChild(item);
  });
}

function renderBoard() {
  const project = currentProject();
  if (!project) {
    els.boardWrap.classList.add('empty');
    els.currentProjectName.textContent = '未選択';
    els.projectMeta.textContent = 'マップを作成して始める';
    els.analysisNotes.value = '';
    els.customPrompt.value = '';
    els.mapImage.removeAttribute('src');
    els.playerLayer.innerHTML = '';
    els.overlaySvg.innerHTML = '';
    els.chatLog.innerHTML = '';
    return;
  }

  els.boardWrap.classList.remove('empty');
  els.mapImage.src = project.imageData;
  els.currentProjectName.textContent = project.name;
  els.projectMeta.textContent = `基準1辺: ${project.unitCm}cm / プレーヤー ${project.players.length}人 / 射線 ${project.lines.length}本 / 弱点 ${project.weaks.length}個`;
  els.analysisNotes.value = project.notes || '';
  els.customPrompt.value = project.customPrompt || '';
  renderPlayers(project);
  renderOverlay(project);
  renderChat(project);
}

function renderPlayers(project) {
  els.playerLayer.innerHTML = '';
  const show = els.togglePlayers.checked;
  project.players.forEach(player => {
    const node = els.playerTemplate.content.firstElementChild.cloneNode(true);
    node.dataset.id = player.id;
    node.classList.add(player.team === 'ally' ? 'ally' : 'enemy');
    if (!show) node.classList.add('hidden');
    node.style.left = `${player.x * 100}%`;
    node.style.top = `${player.y * 100}%`;
    node.querySelector('.label').textContent = player.label;
    node.addEventListener('pointerdown', event => startDragPlayer(event, player.id));
    els.playerLayer.appendChild(node);
  });
}

function renderOverlay(project) {
  els.overlaySvg.innerHTML = '';
  const showLines = els.toggleLines.checked;
  const showWeaks = els.toggleWeaks.checked;

  project.lines.forEach(line => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    el.setAttribute('x1', `${line.x1 * 100}%`);
    el.setAttribute('y1', `${line.y1 * 100}%`);
    el.setAttribute('x2', `${line.x2 * 100}%`);
    el.setAttribute('y2', `${line.y2 * 100}%`);
    el.setAttribute('class', `sight-line ${showLines ? '' : 'hidden'}`.trim());
    el.dataset.id = line.id;
    els.overlaySvg.appendChild(el);
  });

  project.weaks.forEach(weak => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', `${weak.x * 100}%`);
    circle.setAttribute('cy', `${weak.y * 100}%`);
    circle.setAttribute('r', '14');
    circle.setAttribute('class', `weak-point ${showWeaks ? '' : 'hidden'}`.trim());
    circle.dataset.id = weak.id;
    els.overlaySvg.appendChild(circle);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', `${weak.x * 100}%`);
    text.setAttribute('y', `${weak.y * 100}%`);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'middle');
    text.setAttribute('class', `weak-label ${showWeaks ? '' : 'hidden'}`.trim());
    text.dataset.id = weak.id;
    text.textContent = weak.label || '弱';
    els.overlaySvg.appendChild(text);
  });
}

function renderChat(project) {
  els.chatLog.innerHTML = '';
  (project.chat || []).forEach(message => {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${message.role}`;
    bubble.textContent = message.content;
    els.chatLog.appendChild(bubble);
  });
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

function renderAll() {
  renderProjectList();
  renderBoard();
}

function createProject({ name, imageData, unitCm }) {
  const project = {
    id: uid('project'),
    name,
    imageData,
    unitCm,
    notes: '',
    customPrompt: '',
    players: [],
    lines: [],
    weaks: [],
    chat: [
      {
        role: 'ai',
        content: 'マップが作成されたよ。まずは味方と敵を置いて、初動・強ポジ・危険射線を一緒に整理しよう。'
      }
    ],
    updatedAt: new Date().toISOString(),
  };
  state.projects.unshift(project);
  state.currentProjectId = project.id;
  saveState();
  renderAll();
}

function updateProject(mutator) {
  const project = currentProject();
  if (!project) return;
  mutator(project);
  project.updatedAt = new Date().toISOString();
  saveState();
  renderAll();
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

function getRelativePoint(event) {
  const rect = els.boardWrap.getBoundingClientRect();
  const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
  const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
  return { x, y };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function addPlayer(team, point) {
  updateProject(project => {
    const count = project.players.filter(p => p.team === team).length + 1;
    project.players.push({
      id: uid('player'),
      team,
      label: `${team === 'ally' ? 'A' : 'E'}${count}`,
      x: point.x,
      y: point.y,
    });
  });
}

function addWeak(point) {
  updateProject(project => {
    project.weaks.push({ id: uid('weak'), x: point.x, y: point.y, label: `弱${project.weaks.length + 1}` });
  });
}

function addLine(start, end) {
  updateProject(project => {
    project.lines.push({ id: uid('line'), x1: start.x, y1: start.y, x2: end.x, y2: end.y });
  });
}

function eraseAt(point) {
  updateProject(project => {
    const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.04;
    project.players = project.players.filter(p => !near(point, p));
    project.weaks = project.weaks.filter(w => !near(point, w));
    project.lines = project.lines.filter(line => {
      const mid = { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 };
      return !near(point, mid);
    });
  });
}

function startDragPlayer(event, playerId) {
  if (state.currentTool !== 'select') return;
  state.dragPlayerId = playerId;
  state.dragPointerId = event.pointerId;
  event.target.setPointerCapture(event.pointerId);
}

function moveDraggedPlayer(event) {
  if (!state.dragPlayerId) return;
  const point = getRelativePoint(event);
  updateProject(project => {
    const player = project.players.find(p => p.id === state.dragPlayerId);
    if (!player) return;
    player.x = point.x;
    player.y = point.y;
  });
}

function stopDragPlayer() {
  state.dragPlayerId = null;
  state.dragPointerId = null;
}

function handleBoardPointerDown(event) {
  if (event.target.closest('.player')) return;
  const project = currentProject();
  if (!project) return;
  const point = getRelativePoint(event);

  if (state.currentTool === 'playerA') addPlayer('ally', point);
  else if (state.currentTool === 'playerB') addPlayer('enemy', point);
  else if (state.currentTool === 'weak') addWeak(point);
  else if (state.currentTool === 'erase') eraseAt(point);
  else if (state.currentTool === 'line') {
    if (!state.lineDraftStart) {
      state.lineDraftStart = point;
    } else {
      addLine(state.lineDraftStart, point);
      state.lineDraftStart = null;
    }
  }
}

function applyPreset(count) {
  updateProject(project => {
    project.players = [];
    const positions = {
      ally: [
        [0.15, 0.25], [0.15, 0.45], [0.15, 0.65], [0.27, 0.35], [0.27, 0.55]
      ],
      enemy: [
        [0.85, 0.25], [0.85, 0.45], [0.85, 0.65], [0.73, 0.35], [0.73, 0.55]
      ]
    };
    ['ally', 'enemy'].forEach(team => {
      for (let i = 0; i < count; i += 1) {
        const [x, y] = positions[team][i];
        project.players.push({
          id: uid('player'),
          team,
          label: `${team === 'ally' ? 'A' : 'E'}${i + 1}`,
          x, y,
        });
      }
    });
  });
}

function generateAiReply(project, userText) {
  const ally = project.players.filter(p => p.team === 'ally');
  const enemy = project.players.filter(p => p.team === 'enemy');
  const weakCount = project.weaks.length;
  const lineCount = project.lines.length;

  const suggestions = [];
  suggestions.push(`現状整理：味方${ally.length}人、敵${enemy.length}人、射線${lineCount}本、弱点${weakCount}個。`);

  if (ally.length !== enemy.length) {
    suggestions.push('人数差があるから、純粋な撃ち合い評価より「どこで数的有利を作るか」を先に決めた方がいい。');
  } else {
    suggestions.push('人数は同条件。初動の取り合いと、どの角度を2枚で重ねるかが勝負になりやすい。');
  }

  if (lineCount < Math.max(2, ally.length)) {
    suggestions.push('射線情報がまだ少ない。最低でも「主導権を取る射線」「詰めを止める射線」「裏取り警戒射線」の3種類を引くと整理しやすい。');
  }

  if (weakCount === 0) {
    suggestions.push('弱点マークがまだ無い。自分が最初に抜かれやすい角、跨がれたら終わる角、見落とし角の3点から洗うといい。');
  }

  const leftBiasAllies = ally.filter(p => p.x < 0.4).length;
  const rightBiasAllies = ally.filter(p => p.x > 0.6).length;
  if (leftBiasAllies === ally.length && ally.length > 0) {
    suggestions.push('味方が左寄りに偏ってる。逆サイドの圧がゼロだと相手に横移動の自由を与えるリスクがある。');
  } else if (rightBiasAllies === ally.length && ally.length > 0) {
    suggestions.push('味方が右寄りに偏ってる。逆サイドの捨て方を明確にしないと、中央を割られやすい。');
  } else if (ally.length > 1) {
    suggestions.push('味方配置に左右差があるのは悪くない。ただし「釣り役」と「取り切る役」を分けないと散らばっただけで終わる。');
  }

  if (/初動|ブレイク|スタート/.test(userText)) {
    suggestions.push('初動は「一番強い場所を取りにいく人」と「そこに射線を通して守る人」をセットで考えるのが基本。単独先行は再現性が落ちる。');
  }

  if (/速攻|前ブレ|ラッシュ/.test(userText)) {
    suggestions.push('相手が速攻型なら、前に勝つより“通過点”を撃てる角を用意した方が止めやすい。置きエイムの位置を先に決める。');
  }

  if (/守り|受け|引き/.test(userText)) {
    suggestions.push('受けに回るなら、1回防いだ後の返し動作まで決めるべき。守るだけだと押し込み直される。');
  }

  if (project.notes) {
    suggestions.push(`メモ反映：${project.notes.slice(0, 120)}`);
  }
  if (project.customPrompt) {
    suggestions.push(`カスタムルール反映：${project.customPrompt.slice(0, 120)}`);
  }

  suggestions.push(`今回の問いへの返答：${userText}`);
  suggestions.push('次の一手：①危険射線を3本追加 ②勝ち筋の役割分担を1行で書く ③相手の最速侵入地点に弱点マークを打つ。');

  return suggestions.join('\n');
}

function sendChat() {
  const project = currentProject();
  const text = els.chatInput.value.trim();
  if (!project || !text) return;
  updateProject(p => {
    p.chat.push({ role: 'user', content: text });
    p.chat.push({ role: 'ai', content: generateAiReply(p, text) });
  });
  els.chatInput.value = '';
}

function exportProject() {
  const project = currentProject();
  if (!project) return;
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^a-z0-9-_ぁ-んァ-ン一-龥]/gi, '_')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importProject(project) {
  const incoming = { ...project, id: uid('project'), updatedAt: new Date().toISOString() };
  state.projects.unshift(incoming);
  state.currentProjectId = incoming.id;
  saveState();
  renderAll();
}

function clearChat() {
  updateProject(project => {
    project.chat = [{ role: 'ai', content: '会話をクリアしたよ。新しい前提でまた詰めよう。' }];
  });
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function initEvents() {
  els.newProjectBtn.addEventListener('click', () => els.newProjectDialog.showModal());

  els.newProjectForm.addEventListener('submit', async event => {
    event.preventDefault();
    const file = els.mapImageInput.files?.[0];
    const name = els.projectNameInput.value.trim();
    const unitCm = Number(els.mapUnitInput.value || 50);
    if (!file || !name) return;
    const imageData = await readFileAsDataURL(file);
    createProject({ name, imageData, unitCm });
    els.newProjectDialog.close();
    els.newProjectForm.reset();
    els.mapUnitInput.value = 50;
  });

  els.saveProjectBtn.addEventListener('click', () => {
    const project = currentProject();
    if (!project) return;
    updateProject(p => {
      p.notes = els.analysisNotes.value;
      p.customPrompt = els.customPrompt.value;
    });
  });

  els.exportProjectBtn.addEventListener('click', exportProject);

  els.importProjectInput.addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text);
      importProject(parsed);
    } catch (error) {
      alert('JSONの読み込みに失敗したよ');
      console.error(error);
    } finally {
      event.target.value = '';
    }
  });

  els.toolButtons.forEach(btn => btn.addEventListener('click', () => {
    state.currentTool = btn.dataset.tool;
    state.lineDraftStart = null;
    els.toolButtons.forEach(b => b.classList.toggle('active', b === btn));
  }));

  els.boardWrap.addEventListener('pointerdown', handleBoardPointerDown);
  window.addEventListener('pointermove', moveDraggedPlayer);
  window.addEventListener('pointerup', stopDragPlayer);
  window.addEventListener('pointercancel', stopDragPlayer);

  els.applyPresetBtn.addEventListener('click', () => applyPreset(Number(els.presetSelect.value)));

  [els.togglePlayers, els.toggleLines, els.toggleWeaks].forEach(input => {
    input.addEventListener('change', renderBoard);
  });

  els.analysisNotes.addEventListener('change', () => updateProject(project => { project.notes = els.analysisNotes.value; }));
  els.customPrompt.addEventListener('change', () => updateProject(project => { project.customPrompt = els.customPrompt.value; }));
  els.savePromptBtn.addEventListener('click', () => updateProject(project => { project.customPrompt = els.customPrompt.value; }));

  els.clearLinesBtn.addEventListener('click', () => updateProject(project => { project.lines = []; }));
  els.clearWeaksBtn.addEventListener('click', () => updateProject(project => { project.weaks = []; }));
  els.resetPlayersBtn.addEventListener('click', () => updateProject(project => { project.players = []; }));

  els.sendChatBtn.addEventListener('click', sendChat);
  els.chatInput.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') sendChat();
  });
  els.clearChatBtn.addEventListener('click', clearChat);
}

loadState();
initEvents();
renderAll();

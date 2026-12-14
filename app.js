let appData = null;
let currentLeagueId = null;
let currentDateFilter = 'all';

function formatDateRu(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const p = isoDate.split('-');
  return `${p[2]}.${p[1]}.${p[0]}`;
}

async function init() {
  try {
    const response = await fetch('data.json?v=' + Date.now());
    if (!response.ok) throw new Error('Не удалось загрузить data.json');
    appData = await response.json();

    document.getElementById('tournament-title').textContent = appData.tournamentInfo.name;

    const savedLeague = localStorage.getItem('selectedLeague');
    const leagueExists = appData.leagues.some(l => l.id === savedLeague);
    currentLeagueId = leagueExists ? savedLeague : appData.leagues[0].id;

    setupBottomNav();
    setupScrollTopButton();
    renderLeagues();
    renderAllContent();
    renderInfo();
  } catch (error) {
    document.getElementById('matches-list').innerHTML =
      `<div class="card" style="color:red;">Ошибка: ${error.message}</div>`;
  }
}

function setupBottomNav() {
  const navButtons = document.querySelectorAll('.nav-btn');
  const sections = document.querySelectorAll('.tab-section');

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      navButtons.forEach(b => b.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.getAttribute('data-target')).classList.add('active');
      window.scrollTo(0, 0);
    });
  });
}

function setupScrollTopButton() {
  const scrollBtn = document.getElementById('scroll-top-btn');
  window.addEventListener('scroll', () => {
    scrollBtn.classList.toggle('visible', window.scrollY > 300);
  });
  scrollBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function renderLeagues() {
  const container = document.getElementById('leagues-container');
  container.innerHTML = '';

  appData.leagues.forEach(league => {
    const btn = document.createElement('button');
    btn.className = 'league-btn' + (league.id === currentLeagueId ? ' active' : '');
    btn.textContent = league.name;
    btn.addEventListener('click', () => {
      currentLeagueId = league.id;
      currentDateFilter = 'all';
      localStorage.setItem('selectedLeague', currentLeagueId);
      renderLeagues();
      renderAllContent();
    });
    container.appendChild(btn);
  });
}

function renderAllContent() {
  renderDateFilter();
  renderMatches();
  renderTable();
  renderScorers();
}

function getTeam(teamId) {
  return appData.teams.find(t => t.id === teamId) || { name: 'Неизвестно', city: '' };
}

function renderDateFilter() {
  const select = document.getElementById('dates-filter');
  const leagueMatches = appData.matches.filter(m => m.leagueId === currentLeagueId);
  const uniqueDates = [...new Set(leagueMatches.map(m => m.date))].sort((a, b) => b.localeCompare(a));

  if (uniqueDates.length < 2) {
    select.style.display = 'none';
    return;
  }

  select.style.display = 'block';

  if (currentDateFilter !== 'all' && !uniqueDates.includes(currentDateFilter)) {
    currentDateFilter = 'all';
  }

  select.innerHTML = '<option value="all">📅 Все игровые дни</option>';

  uniqueDates.forEach(dateStr => {
    const option = document.createElement('option');
    option.value = dateStr;
    option.textContent = `Игровой день: ${formatDateRu(dateStr)}`;
    if (currentDateFilter === dateStr) option.selected = true;
    select.appendChild(option);
  });

  select.onchange = (e) => {
    currentDateFilter = e.target.value;
    renderMatches();
  };
}

function renderMatches() {
  const container = document.getElementById('matches-list');
  let leagueMatches = appData.matches.filter(m => m.leagueId === currentLeagueId);

  if (currentDateFilter !== 'all') {
    leagueMatches = leagueMatches.filter(m => m.date === currentDateFilter);
  }

  if (leagueMatches.length === 0) {
    container.innerHTML = '<div class="card placeholder">В этой лиге пока нет матчей</div>';
    return;
  }

  leagueMatches.sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));

  let html = '';
  let currentHeaderDate = null;

  leagueMatches.forEach(match => {
    const formattedDate = formatDateRu(match.date);
    if (formattedDate !== currentHeaderDate) {
      currentHeaderDate = formattedDate;
      const tourLabel = match.tour ? ` • Тур ${match.tour}` : '';
      html += `<div class="tour-header">Игровой день: ${formattedDate}${tourLabel}</div>`;
    }

    const home = getTeam(match.homeTeamId);
    const away = getTeam(match.awayTeamId);
    const isFinished = match.status === 'finished';

    const scoreHtml = isFinished
      ? `<div class="match-score-box">${match.homeScore} : ${match.awayScore}</div>`
      : `<div class="match-score-box scheduled">${match.time}</div>`;

    let goalsHtml = '';
    if (isFinished && match.goals && match.goals.length > 0) {
      const scorersText = match.goals.map(g => `⚽ ${g.player}${g.goals > 1 ? ` (${g.goals})` : ''}`).join(', ');
      goalsHtml = `<div class="match-goals">${scorersText}</div>`;
    }

    let buttonsHtml = '';
    if (match.vkVideoUrl || match.vkPhotoUrl) {
      buttonsHtml += '<div class="media-buttons">';
      if (match.vkVideoUrl) buttonsHtml += `<a href="${match.vkVideoUrl}" target="_blank" class="btn-media btn-video">▶ Смотреть матч (ВК)</a>`;
      if (match.vkPhotoUrl) buttonsHtml += `<a href="${match.vkPhotoUrl}" target="_blank" class="btn-media btn-photo">📷 Фото</a>`;
      buttonsHtml += '</div>';
    }

    html += `
      <div class="card">
        <div class="match-meta">
          <span>📅 ${formattedDate} • ${match.time}</span>
          <span>${isFinished ? 'Завершён' : 'Ожидается'}</span>
        </div>
        <div class="match-teams">
          <div class="team-box home"><span class="team-name">${home.name}</span><span class="team-city">${home.city}</span></div>
          ${scoreHtml}
          <div class="team-box away"><span class="team-name">${away.name}</span><span class="team-city">${away.city}</span></div>
        </div>
        ${goalsHtml}
        ${buttonsHtml}
      </div>`;
  });

  container.innerHTML = html;
}
function renderTable() {
  const container = document.getElementById('table-container');
  const leagueTeams = appData.teams.filter(t => t.leagueId === currentLeagueId);

  if (leagueTeams.length === 0) {
    container.innerHTML = '<p class="placeholder">В этой лиге пока нет команд</p>';
    return;
  }

  const stats = {};
  leagueTeams.forEach(t => {
    stats[t.id] = { id: t.id, name: t.name, city: t.city, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 };
  });

  const finishedMatches = appData.matches.filter(m => m.leagueId === currentLeagueId && m.status === 'finished');

  finishedMatches.forEach(m => {
    const h = stats[m.homeTeamId];
    const a = stats[m.awayTeamId];
    if (!h || !a) return;
    h.played++; a.played++;
    h.gf += m.homeScore; h.ga += m.awayScore;
    a.gf += m.awayScore; a.ga += m.homeScore;
    if (m.homeScore > m.awayScore) { h.wins++; h.points += 3; a.losses++; }
    else if (m.homeScore < m.awayScore) { a.wins++; a.points += 3; h.losses++; }
    else { h.draws++; a.draws++; h.points += 1; a.points += 1; }
  });

  // Считаем мини-таблицу личных встреч для команд с одинаковыми очками
  const getH2H = (teamA, teamB) => {
    const tiedIds = new Set(Object.values(stats).filter(t => t.points === teamA.points).map(t => t.id));
    if (tiedIds.size < 2) return 0;

    const h2h = {};
    tiedIds.forEach(id => { h2h[id] = { pts: 0, gf: 0, ga: 0 }; });

    finishedMatches.forEach(m => {
      if (tiedIds.has(m.homeTeamId) && tiedIds.has(m.awayTeamId)) {
        h2h[m.homeTeamId].gf += m.homeScore;
        h2h[m.homeTeamId].ga += m.awayScore;
        h2h[m.awayTeamId].gf += m.awayScore;
        h2h[m.awayTeamId].ga += m.homeScore;
        if (m.homeScore > m.awayScore) h2h[m.homeTeamId].pts += 3;
        else if (m.homeScore < m.awayScore) h2h[m.awayTeamId].pts += 3;
        else { h2h[m.homeTeamId].pts += 1; h2h[m.awayTeamId].pts += 1; }
      }
    });

    const a = h2h[teamA.id];
    const b = h2h[teamB.id];
    return (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
  };

  // Сортировка: 1. Очки -> 2. Личные встречи -> 3. Общая разница мячей -> 4. Общие забитые мячи
  const sorted = Object.values(stats).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const h2hDiff = getH2H(a, b);
    if (h2hDiff !== 0) return h2hDiff;
    return ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf);
  });

  const table = document.createElement('table');
  table.className = 'data-table';
  table.innerHTML = '<thead><tr><th>#</th><th class="col-left">Команда</th><th>И</th><th>В</th><th>Н</th><th>П</th><th>Мячи</th><th>О</th></tr></thead>';
  const tbody = document.createElement('tbody');

  sorted.forEach((r, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i + 1}</td><td class="col-left"><strong>${r.name}</strong><br><span style="font-size:11px;color:#65676b;">${r.city}</span></td><td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td><td>${r.gf}-${r.ga}</td><td class="points-cell">${r.points}</td>`;
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  container.innerHTML = '';
  container.appendChild(table);
}


function renderScorers() {
  const container = document.getElementById('scorers-container');
  const map = {};

  appData.matches.filter(m => m.leagueId === currentLeagueId && m.status === 'finished').forEach(m => {
    if (!m.goals) return;
    m.goals.forEach(g => {
      const key = `${g.player}_${g.teamId}`;
      if (!map[key]) map[key] = { player: g.player, teamName: getTeam(g.teamId).name, goals: 0 };
      map[key].goals += g.goals;
    });
  });

  const sorted = Object.values(map).sort((a, b) => b.goals - a.goals);
  if (sorted.length === 0) {
    container.innerHTML = '<p class="placeholder">Нет данных о забитых мячах</p>';
    return;
  }

  const table = document.createElement('table');
  table.className = 'data-table';
  table.innerHTML = '<thead><tr><th>#</th><th class="col-left">Игрок</th><th>Голы</th></tr></thead>';
  const tbody = document.createElement('tbody');

  sorted.forEach((s, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i + 1}</td><td class="col-left"><strong>${s.player}</strong><br><span style="font-size:11px;color:#65676b;">${s.teamName}</span></td><td class="points-cell">${s.goals}</td>`;
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  container.innerHTML = '';
  container.appendChild(table);
}

function renderInfo() {
  const info = appData.tournamentInfo;
  const container = document.getElementById('info-container');
  container.innerHTML = '';

  const block1 = document.createElement('div');
  block1.className = 'info-item';
  block1.innerHTML = `<div class="info-label">Место проведения игр</div><div class="info-value">${info.venue}</div><div style="font-size:14px; margin-bottom:10px;">${info.address}</div><a href="${info.mapLink}" target="_blank" class="btn-media btn-photo" style="width:100%;">📍 Открыть на Яндекс.Картах</a>`;

  const hr = document.createElement('hr');
  hr.style.cssText = 'border:none; border-top:1px solid #f0f2f5; margin:16px 0;';

  const block2 = document.createElement('div');
  block2.className = 'info-item';
  block2.innerHTML = `<div class="info-label">Официальные сообщества</div><div class="info-value">Трансляции, видео и фотоотчеты</div><a href="${info.vkGroupUrl}" target="_blank" class="btn-media btn-video" style="width:100%;">Перейти в группу ВКонтакте</a>`;

  if (info.maxGroupUrl) {
    block2.innerHTML += `<a href="${info.maxGroupUrl}" target="_blank" class="btn-media btn-max" style="width:100%;">Перейти в канал MAX</a>`;
  }

  container.appendChild(block1);
  container.appendChild(hr);
  container.appendChild(block2);
}


init();

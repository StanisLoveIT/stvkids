// Глобальные переменные для хранения загруженных данных и текущей лиги
let appData = null;
let currentLeagueId = null;

// 1. ЗАПУСК ПРИЛОЖЕНИЯ ПРИ ОТКРЫТИИ СТРАНИЦЫ
async function init() {
  try {
    // Загружаем файл data.json (добавляем время к адресу, чтобы браузер не кешировал старые данные)
    const response = await fetch('data.json?v=' + Date.now());
    if (!response.ok) throw new Error('Не удалось загрузить data.json');
    appData = await response.json();

    // Устанавливаем название турнира в шапке
    document.getElementById('tournament-title').textContent = appData.tournamentInfo.name;

    // Проверяем, выбирал ли пользователь лигу ранее
    const savedLeague = localStorage.getItem('selectedLeague');
    const leagueExists = appData.leagues.some(l => l.id === savedLeague);
    currentLeagueId = leagueExists ? savedLeague : appData.leagues[0].id;

    // Настраиваем нижнее меню и рисуем все блоки
    setupBottomNav();
    renderLeagues();
    renderAllContent();
    renderInfo();

  } catch (error) {
    console.error(error);
    document.getElementById('matches-list').innerHTML = 
      `<div class="card" style="color:red;">Ошибка загрузки данных: ${error.message}. Проверьте запятые и кавычки в data.json</div>`;
  }
}

// 2. ПЕРЕКЛЮЧЕНИЕ НИЖНИХ ВКЛАДОК
function setupBottomNav() {
  const navButtons = document.querySelectorAll('.nav-btn');
  const sections = document.querySelectorAll('.tab-section');

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      // Убираем активный класс со всех кнопок и секций
      navButtons.forEach(b => b.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));

      // Активируем нажатую кнопку и нужный экран
      btn.classList.add('active');
      const targetId = btn.getAttribute('data-target');
      document.getElementById(targetId).classList.add('active');
      window.scrollTo(0, 0);
    });
  });
}

// 3. ОТРИСОВКА КНОПОК ЛИГ В ШАПКЕ
function renderLeagues() {
  const container = document.getElementById('leagues-container');
  container.innerHTML = '';

  appData.leagues.forEach(league => {
    const btn = document.createElement('button');
    btn.className = 'league-btn' + (league.id === currentLeagueId ? ' active' : '');
    btn.textContent = league.name;

    btn.addEventListener('click', () => {
      currentLeagueId = league.id;
      localStorage.setItem('selectedLeague', currentLeagueId); // Запоминаем выбор
      renderLeagues(); // Обновляем подсветку кнопок
      renderAllContent(); // Перерисовываем матчи, таблицу и бомбардиров
    });

    container.appendChild(btn);
  });
}

// Обновление всех разделов выбранной лиги
function renderAllContent() {
  renderMatches();
  renderTable();
  renderScorers();
}

// Вспомогательная функция: найти команду по её id
function getTeam(teamId) {
  return appData.teams.find(t => t.id === teamId) || { name: 'Неизвестно', city: '' };
}

// 4. ОТРИСОВКА КАРТОЧЕК МАТЧЕЙ
function renderMatches() {
  const container = document.getElementById('matches-list');
  const leagueMatches = appData.matches.filter(m => m.leagueId === currentLeagueId);

  if (leagueMatches.length === 0) {
    container.innerHTML = '<div class="card placeholder">В этой лиге пока нет добавленных матчей</div>';
    return;
  }

  // Сортируем матчи: сначала по номеру тура, затем по дате и времени
  leagueMatches.sort((a, b) => a.tour - b.tour || a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  let html = '';
  let currentTour = null;

  leagueMatches.forEach(match => {
    // Выводим заголовок тура при его смене
    if (match.tour !== currentTour) {
      currentTour = match.tour;
      html += `<div class="tour-header">Тур ${currentTour}</div>`;
    }

    const home = getTeam(match.homeTeamId);
    const away = getTeam(match.awayTeamId);
    const isFinished = match.status === 'finished';

    // Блок счета или времени начала
    const scoreHtml = isFinished
      ? `<div class="match-score-box">${match.homeScore} : ${match.awayScore}</div>`
      : `<div class="match-score-box scheduled">${match.time}</div>`;

    // Блок авторов голов (если есть)
    let goalsHtml = '';
    if (isFinished && match.goals && match.goals.length > 0) {
      const scorersText = match.goals.map(g => {
        const countBadge = g.goals > 1 ? ` (${g.goals})` : '';
        return `⚽ ${g.player}${countBadge}`;
      }).join(', ');
      goalsHtml = `<div class="match-goals">${scorersText}</div>`;
    }

    // Кнопки ВК Видео и Фото (показываем только если ссылки заполнены)
    let buttonsHtml = '';
    if (match.vkVideoUrl || match.vkPhotoUrl) {
      buttonsHtml += '<div class="media-buttons">';
      if (match.vkVideoUrl) {
        buttonsHtml += `<a href="${match.vkVideoUrl}" target="_blank" class="btn-media btn-video">▶ Смотреть матч (ВК)</a>`;
      }
      if (match.vkPhotoUrl) {
        buttonsHtml += `<a href="${match.vkPhotoUrl}" target="_blank" class="btn-media btn-photo">📷 Фото</a>`;
      }
      buttonsHtml += '</div>';
    }

    // Собираем карточку матча
    html += `
      <div class="card">
        <div class="match-meta">
          <span>📅 ${match.date} • ${match.time}</span>
          <span>${isFinished ? 'Завершён' : 'Ожидается'}</span>
        </div>
        <div class="match-teams">
          <div class="team-box home">
            <span class="team-name">${home.name}</span>
            <span class="team-city">${home.city}</span>
          </div>
          ${scoreHtml}
          <div class="team-box away">
            <span class="team-name">${away.name}</span>
            <span class="team-city">${away.city}</span>
          </div>
        </div>
        ${goalsHtml}
        ${buttonsHtml}
      </div>
    `;
  });

  container.innerHTML = html;
}

// 5. АВТОРАСЧЕТ ТУРНИРНОЙ ТАБЛИЦЫ
function renderTable() {
  const container = document.getElementById('table-container');
  const leagueTeams = appData.teams.filter(t => t.leagueId === currentLeagueId);

  if (leagueTeams.length === 0) {
    container.innerHTML = '<p class="placeholder">В этой лиге пока нет команд</p>';
    return;
  }

  // Создаем заготовку статистики для каждой команды лиги
  const stats = {};
  leagueTeams.forEach(team => {
    stats[team.id] = {
      name: team.name,
      city: team.city,
      played: 0, wins: 0, draws: 0, losses: 0,
      gf: 0, ga: 0, points: 0
    };
  });

  // Проходим по всем завершенным матчам этой лиги и начисляем очки
  const finishedMatches = appData.matches.filter(m => m.leagueId === currentLeagueId && m.status === 'finished');

  finishedMatches.forEach(m => {
    const home = stats[m.homeTeamId];
    const away = stats[m.awayTeamId];
    if (!home || !away) return;

    home.played++;
    away.played++;
    home.gf += m.homeScore;
    home.ga += m.awayScore;
    away.gf += m.awayScore;
    away.ga += m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.wins++;
      home.points += 3;
      away.losses++;
    } else if (m.homeScore < m.awayScore) {
      away.wins++;
      away.points += 3;
      home.losses++;
    } else {
      home.draws++;
      away.draws++;
      home.points += 1;
      away.points += 1;
    }
  });

  // Превращаем в массив и сортируем: Очки -> Разница мячей -> Забитые мячи
  const sortedTable = Object.values(stats).sort((a, b) => {
    const diffA = a.gf - a.ga;
    const diffB = b.gf - b.ga;
    return b.points - a.points || diffB - diffA || b.gf - a.gf;
  });

  // Рисуем HTML-таблицу
  let html = `
    <table class="data-table">
      <thead>
        <tr>
          <th>#</th>
          <th class="col-left">Команда</th>
          <th>И</th>
          <th>В</th>
          <th>Н</th>
          <th>П</th>
          <th>Мячи</th>
          <th>О</th>
        </tr>
      </thead>
      <tbody>
  `;

  sortedTable.forEach((row, index) => {
    html += `
      <tr>
        <td>${index + 1}</td>
        <td class="col-left">
          <strong>${row.name}</strong><br>
          <span style="font-size:11px; color:#65676b;">${row.city}</span>
        </td>
        <td>${row.played}</td>
        <td>${row.wins}</td>
        <td>${row.draws}</td>
        <td>${row.losses}</td>
        <td>${row.gf}-${row.ga}</td>
        <td class="points-cell">${row.points}</td>
      </tr>
    `;
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

// 6. АВТОРАСЧЕТ БОМБАРДИРОВ
function renderScorers() {
  const container = document.getElementById('scorers-container');
  const finishedMatches = appData.matches.filter(m => m.leagueId === currentLeagueId && m.status === 'finished');

  const scorersMap = {};

  finishedMatches.forEach(match => {
    if (!match.goals) return;
    match.goals.forEach(g => {
      // Уникальный ключ "Имя + ID команды", чтобы не смешать однофамильцев из разных клубов
      const key = `${g.player}_${g.teamId}`;
      if (!scorersMap[key]) {
        const team = getTeam(g.teamId);
        scorersMap[key] = {
          player: g.player,
          teamName: team.name,
          goals: 0
        };
      }
      scorersMap[key].goals += g.goals;
    });
  });

  const sortedScorers = Object.values(scorersMap).sort((a, b) => b.goals - a.goals);

  if (sortedScorers.length === 0) {
    container.innerHTML = '<p class="placeholder">В этой лиге пока нет данных о забитых мячах</p>';
    return;
  }

  let html = `
    <table class="data-table">
      <thead>
        <tr>
          <th>#</th>
          <th class="col-left">Игрок</th>
          <th>Голы</th>
        </tr>
      </thead>
      <tbody>
  `;

  sortedScorers.forEach((s, index) => {
    html += `
      <tr>
        <td>${index + 1}</td>
        <td class="col-left">
          <strong>${s.player}</strong><br>
          <span style="font-size:11px; color:#65676b;">${s.teamName}</span>
        </td>
        <td class="points-cell">${s.goals}</td>
      </tr>
    `;
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

// 7. ЗАПОЛНЕНИЕ ВКЛАДКИ ИНФО
function renderInfo() {
  const info = appData.tournamentInfo;
  const container = document.getElementById('info-container');

  container.innerHTML = `
    <div class="info-item">
      <div class="info-label">Место проведения игр</div>
      <div class="info-value">${info.venue}</div>
      <div style="font-size:14px; margin-bottom:10px;">${info.address}</div>
      <a href="${info.mapLink}" target="_blank" class="btn-media btn-photo" style="width:100%;">📍 Открыть на Яндекс.Картах</a>
    </div>
    <hr style="border:none; border-top:1px solid #f0f2f5; margin:16px 0;">
    <div class="info-item">
      <div class="info-label">Официальное сообщество</div>
      <div class="info-value">Трансляции, видео и фотоотчеты</div>
      <a href="${info.vkGroupUrl}" target="_blank" class="btn-media btn-video" style="width:100%;">Перейти в группу ВКонтакте</a>
    </div>
  `;
}

// Запускаем всё после загрузки страницы
init();
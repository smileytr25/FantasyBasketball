// Global state
let allPlayers = [];
let filteredPlayers = [];
let draftedPlayers = [];
let currentRound = 1;
let currentPick = 1;
let totalPicks = 1;
let teams = [];
let draftOrder = [];
let recentPicks = [];
let playerQueue = [];
let draftTimer = null;
let timeRemaining = 90;

// Multiplayer state
let myTeamId = null;
let currentPlayerTeam = null;
let isMultiplayer = false;
let playerName = 'Player';
let draftRoomId = null;
let syncInterval = null;
let isRoomHost = false; // Track if this player created the room
let otherPlayerName = null; // Track the other player's name

// WebSocket state
let ws = null;
let wsReconnectTimer = null;
let wsConnected = false;
const WS_URL = window.location.hostname === 'localhost' 
    ? 'ws://localhost:8080' 
    : `wss://${window.location.host}`;

// Draft settings (now configurable)
let TOTAL_TEAMS = 12;
let ROUNDS = 15;
let PICK_TIME = 90; // seconds

// Initialize the draft board
document.addEventListener('DOMContentLoaded', function() {
    initializeTeams();
    loadPlayerData();
    setupEventListeners();
    updateDraftInfo();
});

// Initialize teams
function initializeTeams() {
    // Check for multiplayer setup
    checkMultiplayerSetup();
    
    // Get player names
    let teamNames;
    if (isMultiplayer) {
        // In multiplayer, preserve existing team names if they exist
        if (teams && teams.length >= 2 && teams[0].name && teams[1].name && 
            teams[0].name !== 'Player 1' && teams[1].name !== 'Player 2') {
            console.log('Preserving existing team names:', teams.map(t => t.name));
            // Don't reinitialize - team names are already set correctly
            generateDraftOrder();
            renderTeams();
            renderDraftOrder();
            return;
        }
        
        // Otherwise use player names or defaults
        const player1Name = playerName && myTeamId === 1 ? playerName : 'Player 1';
        const player2Name = playerName && myTeamId === 2 ? playerName : 'Player 2';
        teamNames = [player1Name, player2Name];
        
        // Set TOTAL_TEAMS to 2 for multiplayer
        TOTAL_TEAMS = 2;
        
        console.log('Initializing teams with names:', teamNames);
    } else {
        teamNames = [
            'Team Alpha', 'Team Beta', 'Team Gamma', 'Team Delta',
            'Team Echo', 'Team Foxtrot', 'Team Golf', 'Team Hotel',
            'Team India', 'Team Juliet', 'Team Kilo', 'Team Lima'
        ];
    }
    
    teams = teamNames.slice(0, TOTAL_TEAMS).map((name, index) => ({
        id: index + 1,
        name: name,
        roster: [],
        picks: 0
    }));
    
    // Generate snake draft order
    generateDraftOrder();
    renderTeams();
    renderDraftOrder();
}

// Check multiplayer setup from URL parameters
function checkMultiplayerSetup() {
    const urlParams = new URLSearchParams(window.location.search);
    const teamParam = urlParams.get('team');
    const nameParam = urlParams.get('name');
    const roomParam = urlParams.get('room');
    
    if (teamParam && nameParam && roomParam) {
        isMultiplayer = true;
        myTeamId = parseInt(teamParam);
        playerName = decodeURIComponent(nameParam);
        draftRoomId = roomParam;
        TOTAL_TEAMS = 2; // Force 2-player game
        
        // Update page title
        document.title = `Fantasy Basketball Draft - ${playerName}`;
        
        // Update header
        const leagueName = document.querySelector('.league-name');
        if (leagueName) {
            leagueName.textContent = `${playerName}'s Draft Board`;
        }
    }
}

// Get other player name from current teams or fallback
function getOtherPlayerName() {
    if (teams && teams.length >= 2) {
        if (myTeamId === 1) {
            return teams[1]?.name || 'Player 2';
        } else {
            return teams[0]?.name || 'Player 1';
        }
    }
    return myTeamId === 1 ? 'Player 2' : 'Player 1';
}

// Generate snake draft order
function generateDraftOrder() {
    draftOrder = [];
    for (let round = 1; round <= ROUNDS; round++) {
        if (round % 2 === 1) {
            // Odd rounds: 1-12
            for (let team = 1; team <= TOTAL_TEAMS; team++) {
                draftOrder.push({ round, pick: draftOrder.length + 1, team });
            }
        } else {
            // Even rounds: 12-1 (snake)
            for (let team = TOTAL_TEAMS; team >= 1; team--) {
                draftOrder.push({ round, pick: draftOrder.length + 1, team });
            }
        }
    }
}

// Load player data from CSV files
async function loadPlayerData() {
    try {
        // Load player names and teams
        const playersResponse = await fetch('data/players.csv');
        const playersText = await playersResponse.text();
        const playersData = parseCSV(playersText);
        
        // Load player stats
        const statsResponse = await fetch('data/players_stats_enhanced.csv');
        const statsText = await statsResponse.text();
        const statsData = parseCSV(statsText);
        
        // Combine the data
        allPlayers = combinePlayerData(playersData, statsData);
        filteredPlayers = [...allPlayers];
        
        applyFilters();
        
    } catch (error) {
        console.error('Error loading player data:', error);
        // Fallback: create sample data
        createSampleData();
    }
}

// Parse CSV data
function parseCSV(text) {
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',');
    
    return lines.slice(1).map(line => {
        const values = line.split(',');
        const obj = {};
        headers.forEach((header, index) => {
            obj[header.trim()] = values[index] ? values[index].trim() : '';
        });
        return obj;
    });
}

// Combine player data from both CSV files
function combinePlayerData(playersData, statsData) {
    return statsData.map((stats, index) => {
        const playerInfo = playersData[index] || {};
        
        return {
            id: index + 1,
            name: playerInfo.Player || `Player ${index + 1}`,
            team: playerInfo.Tm || 'FA',
            position: stats.Pos || 'F',
            stats: {
                games: parseFloat(stats.G) || 0,
                gamesStarted: parseFloat(stats.GS) || 0,
                minutes: parseFloat(stats.MP) || 0,
                points: parseFloat(stats.PTS) || 0,
                rebounds: parseFloat(stats.TRB) || 0,
                assists: parseFloat(stats.AST) || 0,
                steals: parseFloat(stats.STL) || 0,
                blocks: parseFloat(stats.BLK) || 0,
                turnovers: parseFloat(stats.TOV) || 0,
                fieldGoalPct: parseFloat(stats['FG%']) || 0,
                threePointPct: parseFloat(stats['3P%']) || 0,
                freeThrowPct: parseFloat(stats['FT%']) || 0,
                fg: parseFloat(stats.FG) || 0,
                fga: parseFloat(stats.FGA) || 0,
                threeP: parseFloat(stats['3P']) || 0,
                threePA: parseFloat(stats['3PA']) || 0,
                ft: parseFloat(stats.FT) || 0,
                fta: parseFloat(stats.FTA) || 0
            },
            drafted: false,
            draftedBy: null,
            draftedAt: null,
            fantasyScore: calculateFantasyScore(stats)
        };
    }).sort((a, b) => b.fantasyScore - a.fantasyScore);
}

// Calculate fantasy score for ranking
function calculateFantasyScore(stats) {
    const pts = parseFloat(stats.PTS) || 0;
    const reb = parseFloat(stats.TRB) || 0;
    const ast = parseFloat(stats.AST) || 0;
    const stl = parseFloat(stats.STL) || 0;
    const blk = parseFloat(stats.BLK) || 0;
    const fg = parseFloat(stats.FG) || 0;
    const fga = parseFloat(stats.FGA) || 0;
    const ft = parseFloat(stats.FT) || 0;
    const fta = parseFloat(stats.FTA) || 0;
    const tov = parseFloat(stats.TOV) || 0;
    
    // Standard fantasy basketball scoring
    return pts + reb + (ast * 1.5) + (stl * 2) + (blk * 2) + fg - (fga * 0.5) + ft - (fta * 0.5) - (tov * 1.5);
}

// Create sample data if CSV loading fails
function createSampleData() {
    allPlayers = Array.from({length: 200}, (_, i) => ({
        id: i + 1,
        name: `Player ${i + 1}`,
        team: ['LAL', 'GSW', 'BOS', 'MIA', 'PHX'][i % 5],
        position: ['PG', 'SG', 'SF', 'PF', 'C'][i % 5],
        stats: {
            games: Math.floor(Math.random() * 82) + 1,
            minutes: Math.floor(Math.random() * 35) + 10,
            points: Math.floor(Math.random() * 30) + 5,
            rebounds: Math.floor(Math.random() * 12) + 2,
            assists: Math.floor(Math.random() * 10) + 1,
            steals: Math.random() * 2 + 0.5,
            blocks: Math.random() * 2 + 0.2,
            turnovers: Math.random() * 4 + 1,
            fieldGoalPct: Math.random() * 0.3 + 0.4,
            threePointPct: Math.random() * 0.2 + 0.3,
            freeThrowPct: Math.random() * 0.2 + 0.7
        },
        drafted: false,
        draftedBy: null,
        draftedAt: null,
        fantasyScore: Math.random() * 100 + 20
    })).sort((a, b) => b.fantasyScore - a.fantasyScore);
    
    filteredPlayers = [...allPlayers];
    applyFilters();
}

// Render player list
function renderPlayers() {
    const playerList = document.getElementById('playerList');
    playerList.innerHTML = '';
    
    filteredPlayers.forEach(player => {
        const playerCard = createPlayerCard(player);
        playerList.appendChild(playerCard);
    });
}

// Create player card element
function createPlayerCard(player) {
    const card = document.createElement('div');
    card.className = `player-card ${player.drafted ? 'drafted' : ''}`;
    card.onclick = () => openPlayerModal(player);
    
    card.innerHTML = `
        <div class="player-header">
            <div class="player-info">
                <div class="player-name">${player.name}</div>
                <div class="player-details">
                    <span class="position">${player.position}</span>
                    <span class="team">${player.team}</span>
                    ${player.drafted ? `<span class="drafted-info">Drafted by ${teams[player.draftedBy - 1]?.name}</span>` : ''}
                </div>
            </div>
            ${!player.drafted ? `
                <div class="player-actions">
                    <button class="draft-quick-btn" onclick="event.stopPropagation(); draftPlayerWithTimer(${player.id})">Draft</button>
                    <button class="queue-quick-btn" onclick="event.stopPropagation(); addToQueue(${player.id})">Queue</button>
                </div>
            ` : ''}
        </div>
        <div class="player-stats">
            <div class="stat-item">
                <span class="stat-value">${player.stats.points.toFixed(1)}</span>
                <span class="stat-label">PPG</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${player.stats.rebounds.toFixed(1)}</span>
                <span class="stat-label">RPG</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${player.stats.assists.toFixed(1)}</span>
                <span class="stat-label">APG</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${(player.stats.fieldGoalPct * 100).toFixed(1)}%</span>
                <span class="stat-label">FG%</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${player.stats.steals.toFixed(1)}</span>
                <span class="stat-label">STL</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${player.stats.blocks.toFixed(1)}</span>
                <span class="stat-label">BLK</span>
            </div>
        </div>
    `;
    
    return card;
}

// Open player modal
function openPlayerModal(player) {
    const modal = document.getElementById('playerModal');
    const playerName = document.getElementById('modalPlayerName');
    const draftBtn = document.getElementById('draftPlayerBtn');
    const queueBtn = document.getElementById('queuePlayerBtn');
    
    playerName.textContent = `${player.name} - ${player.position} (${player.team})`;
    
    // Populate stats
    const statsGrid = modal.querySelector('.player-stats-grid');
    statsGrid.innerHTML = `
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.points.toFixed(1)}</div>
            <div class="modal-stat-label">Points</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.rebounds.toFixed(1)}</div>
            <div class="modal-stat-label">Rebounds</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.assists.toFixed(1)}</div>
            <div class="modal-stat-label">Assists</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.steals.toFixed(1)}</div>
            <div class="modal-stat-label">Steals</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.blocks.toFixed(1)}</div>
            <div class="modal-stat-label">Blocks</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${(player.stats.fieldGoalPct * 100).toFixed(1)}%</div>
            <div class="modal-stat-label">FG%</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${(player.stats.threePointPct * 100).toFixed(1)}%</div>
            <div class="modal-stat-label">3P%</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${(player.stats.freeThrowPct * 100).toFixed(1)}%</div>
            <div class="modal-stat-label">FT%</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.minutes.toFixed(1)}</div>
            <div class="modal-stat-label">Minutes</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.games}</div>
            <div class="modal-stat-label">Games</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.stats.turnovers.toFixed(1)}</div>
            <div class="modal-stat-label">Turnovers</div>
        </div>
        <div class="modal-stat-item">
            <div class="modal-stat-value">${player.fantasyScore.toFixed(1)}</div>
            <div class="modal-stat-label">Fantasy Score</div>
        </div>
    `;
    
    // Set up action buttons
    if (player.drafted) {
        draftBtn.style.display = 'none';
        queueBtn.textContent = 'Player Drafted';
        queueBtn.disabled = true;
    } else {
        draftBtn.style.display = 'block';
        draftBtn.onclick = () => {
            draftPlayerWithTimer(player.id);
            closePlayerModal();
        };
        
        queueBtn.style.display = 'block';
        queueBtn.textContent = playerQueue.some(p => p.id === player.id) ? 'Remove from Queue' : 'Add to Queue';
        queueBtn.disabled = false;
        queueBtn.onclick = () => {
            if (playerQueue.some(p => p.id === player.id)) {
                removeFromQueue(player.id);
            } else {
                addToQueue(player.id);
            }
            queueBtn.textContent = playerQueue.some(p => p.id === player.id) ? 'Remove from Queue' : 'Add to Queue';
        };
    }
    
    modal.classList.add('active');
}

// Close player modal
function closePlayerModal() {
    const modal = document.getElementById('playerModal');
    modal.classList.remove('active');
}

// Settings Modal Functions
function openSettingsModal() {
    const modal = document.getElementById('settingsModal');
    
    // Load current settings into the form
    document.getElementById('pickTime').value = PICK_TIME;
    document.getElementById('autoPickEnabled').checked = true;
    document.getElementById('numTeams').value = TOTAL_TEAMS;
    document.getElementById('numRounds').value = ROUNDS;
    document.getElementById('snakeDraft').checked = true;
    document.getElementById('showFantasyScores').checked = true;
    document.getElementById('showPositionRanks').checked = false;
    document.getElementById('defaultFilter').value = currentAvailabilityFilter;
    
    modal.classList.add('active');
}

function closeSettingsModal() {
    const modal = document.getElementById('settingsModal');
    modal.classList.remove('active');
}

function applySettings() {
    // Get new settings
    const newPickTime = parseInt(document.getElementById('pickTime').value);
    const autoPickEnabled = document.getElementById('autoPickEnabled').checked;
    const newTeamCount = parseInt(document.getElementById('numTeams').value);
    const newRoundCount = parseInt(document.getElementById('numRounds').value);
    const isSnakeDraft = document.getElementById('snakeDraft').checked;
    const showFantasyScores = document.getElementById('showFantasyScores').checked;
    const showPositionRanks = document.getElementById('showPositionRanks').checked;
    const defaultFilter = document.getElementById('defaultFilter').value;
    
    // Apply timer settings
    if (newPickTime !== PICK_TIME) {
        PICK_TIME = newPickTime;
        timeRemaining = newPickTime;
        updateTimerDisplay();
    }
    
    // Check if draft format changed
    const formatChanged = (newTeamCount !== TOTAL_TEAMS || newRoundCount !== ROUNDS);
    
    if (formatChanged && confirm('Changing draft format will reset the current draft. Continue?')) {
        resetDraftWithNewFormat(newTeamCount, newRoundCount, isSnakeDraft);
    }
    
    // Apply display settings
    if (showPositionRanks) {
        addPositionRankings();
    }
    
    // Apply default filter
    if (defaultFilter !== currentAvailabilityFilter) {
        // Update the filter buttons
        document.querySelectorAll('.control-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.textContent.toLowerCase() === defaultFilter || 
                (defaultFilter === 'all' && btn.textContent === 'All')) {
                btn.classList.add('active');
            }
        });
        filterByAvailability(defaultFilter);
    }
    
    // Re-render with new settings
    applyFilters();
    
    closeSettingsModal();
}

// Check if it's my turn to draft
function isMyTurn() {
    if (!isMultiplayer) return true;
    
    const currentDraftPick = draftOrder[totalPicks - 1];
    return currentDraftPick && currentDraftPick.team === myTeamId;
}

// Draft player
function draftPlayer(playerId) {
    const player = allPlayers.find(p => p.id === playerId);
    if (!player || player.drafted) return;
    
    // In multiplayer, only allow drafting on your turn
    if (isMultiplayer && !isMyTurn()) {
        alert("It's not your turn to draft!");
        return;
    }
    
    const currentDraftPick = draftOrder[totalPicks - 1];
    
    // Mark player as drafted
    player.drafted = true;
    player.draftedBy = currentDraftPick.team;
    player.draftedAt = totalPicks;
    
    // Add to team roster
    teams[currentDraftPick.team - 1].roster.push(player);
    teams[currentDraftPick.team - 1].picks++;
    
    // Add to recent picks
    recentPicks.unshift({
        player: player,
        team: teams[currentDraftPick.team - 1].name,
        pick: totalPicks,
        round: currentRound
    });
    
    // Remove from queue if present
    removeFromQueue(playerId);
    
    // Update draft state
    advanceDraft();
    
    // Save state for multiplayer
    saveDraftState();
    
    // Re-render
    applyFilters();
    renderTeams();
    renderDraftOrder();
    renderRecentPicks();
    renderQueue();
}

// Add player to queue
function addToQueue(playerId) {
    const player = allPlayers.find(p => p.id === playerId);
    if (player && !player.drafted && !playerQueue.some(p => p.id === playerId)) {
        playerQueue.push(player);
    }
}

// Remove player from queue
function removeFromQueue(playerId) {
    playerQueue = playerQueue.filter(p => p.id !== playerId);
}

// Advance draft to next pick
function advanceDraft() {
    totalPicks++;
    
    if (totalPicks > TOTAL_TEAMS * ROUNDS) {
        // Draft complete
        stopDraftTimer();
        alert('Draft Complete!');
        return;
    }
    
    // Calculate current round and pick
    currentRound = Math.ceil(totalPicks / TOTAL_TEAMS);
    const pickInRound = ((totalPicks - 1) % TOTAL_TEAMS) + 1;
    
    updateDraftInfo();
    
    // Reset and start timer for next pick
    startDraftTimer();
}

// Update draft info display
function updateDraftInfo() {
    const roundElement = document.querySelector('.round');
    const pickElement = document.querySelector('.pick');
    const turnIndicator = document.getElementById('turnIndicator');
    
    roundElement.textContent = `Round ${currentRound}`;
    pickElement.textContent = `Pick ${currentRound}.${String(((totalPicks - 1) % TOTAL_TEAMS) + 1).padStart(2, '0')}`;
    
    // Update turn indicator for multiplayer
    if (isMultiplayer && turnIndicator) {
        const currentDraftPick = draftOrder[totalPicks - 1];
        if (currentDraftPick) {
            const currentTeam = teams[currentDraftPick.team - 1];
            const isMyTurnNow = currentDraftPick.team === myTeamId;
            
            if (isMyTurnNow) {
                turnIndicator.textContent = "YOUR TURN";
                turnIndicator.className = "turn-indicator my-turn";
            } else {
                turnIndicator.textContent = `${currentTeam.name}'s Turn`;
                turnIndicator.className = "turn-indicator other-turn";
            }
        }
    }
}

// Render teams
function renderTeams() {
    const teamsContainer = document.getElementById('teamsContainer');
    teamsContainer.innerHTML = '';
    
    teams.forEach((team, index) => {
        const isOnClock = totalPicks <= TOTAL_TEAMS * ROUNDS && 
                         draftOrder[totalPicks - 1].team === team.id;
        const isMyTeam = isMultiplayer && team.id === myTeamId;
        
        const teamCard = document.createElement('div');
        teamCard.className = `team-card ${isOnClock ? 'on-clock' : ''} ${isMyTeam ? 'my-team' : ''}`;
        teamCard.onclick = () => showTeamRoster(team);
        
        const positionCounts = getPositionCounts(team.roster);
        
        teamCard.innerHTML = `
            <div class="team-name">${team.name} ${isMyTeam ? '👤' : ''} ${isOnClock ? '⏰' : ''}</div>
            <div class="team-picks">${team.picks}/${ROUNDS} picks</div>
            <div class="team-positions">
                PG:${positionCounts.PG} SG:${positionCounts.SG} SF:${positionCounts.SF} PF:${positionCounts.PF} C:${positionCounts.C}
            </div>
        `;
        teamsContainer.appendChild(teamCard);
    });
}

// Show team roster modal
function showTeamRoster(team) {
    const modal = document.getElementById('playerModal');
    const playerName = document.getElementById('modalPlayerName');
    const modalBody = modal.querySelector('.modal-body');
    
    playerName.textContent = `${team.name} Roster (${team.roster.length}/${ROUNDS})`;
    
    const rosterHTML = team.roster.length > 0 ? 
        team.roster.map(player => `
            <div class="roster-player">
                <div class="roster-player-info">
                    <span class="roster-player-name">${player.name}</span>
                    <span class="roster-player-details">${player.position} - ${player.team}</span>
                </div>
                <div class="roster-player-stats">
                    ${player.stats.points.toFixed(1)} PPG | ${player.stats.rebounds.toFixed(1)} RPG | ${player.stats.assists.toFixed(1)} APG
                </div>
            </div>
        `).join('') : 
        '<div class="empty-roster">No players drafted yet</div>';
    
    modalBody.innerHTML = `
        <div class="team-roster-display">
            ${rosterHTML}
        </div>
        <div class="modal-actions">
            <button class="queue-btn" onclick="closePlayerModal()">Close</button>
        </div>
    `;
    
    modal.classList.add('active');
}

// Render draft order
function renderDraftOrder() {
    const draftOrderContainer = document.getElementById('draftOrder');
    draftOrderContainer.innerHTML = '';
    
    // Show next 10 picks
    const startIndex = totalPicks - 1;
    const endIndex = Math.min(startIndex + 10, draftOrder.length);
    
    for (let i = startIndex; i < endIndex; i++) {
        const pick = draftOrder[i];
        const pickElement = document.createElement('div');
        pickElement.className = `draft-pick ${i === startIndex ? 'current' : ''}`;
        pickElement.innerHTML = `
            <span>${pick.round}.${String(((pick.pick - 1) % TOTAL_TEAMS) + 1).padStart(2, '0')}</span>
            <span>${teams[pick.team - 1].name}</span>
        `;
        draftOrderContainer.appendChild(pickElement);
    }
}

// Render recent picks
function renderRecentPicks() {
    const recentPicksContainer = document.getElementById('recentPicks');
    recentPicksContainer.innerHTML = '';
    
    recentPicks.slice(0, 10).forEach(pick => {
        const pickElement = document.createElement('div');
        pickElement.className = 'recent-pick';
        pickElement.innerHTML = `
            <div class="pick-info">
                <div class="pick-player">${pick.player.name}</div>
                <div class="pick-details">${pick.team} - ${pick.round}.${String(((pick.pick - 1) % TOTAL_TEAMS) + 1).padStart(2, '0')}</div>
            </div>
        `;
        recentPicksContainer.appendChild(pickElement);
    });
}

// Render queue
function renderQueue() {
    const queueContainer = document.getElementById('queueList');
    const draftQueueBtn = document.getElementById('draftQueueBtn');
    
    queueContainer.innerHTML = '';
    
    if (playerQueue.length === 0) {
        queueContainer.innerHTML = '<div class="empty-queue">No players queued</div>';
        draftQueueBtn.disabled = true;
        return;
    }
    
    // Check if first player is still available
    const nextPlayer = playerQueue[0];
    draftQueueBtn.disabled = !nextPlayer || nextPlayer.drafted;
    
    playerQueue.forEach((player, index) => {
        const queueElement = document.createElement('div');
        queueElement.className = `queue-item ${player.drafted ? 'drafted' : ''}`;
        queueElement.innerHTML = `
            <div class="queue-player-info">
                <div class="queue-player-name">${player.name} ${player.drafted ? '(DRAFTED)' : ''}</div>
                <div class="queue-player-details">${player.position} - ${player.team}</div>
            </div>
            <div class="queue-actions">
                <button class="queue-up-btn" ${index === 0 ? 'disabled' : ''} 
                        onclick="moveQueueUp(${player.id})">↑</button>
                <button class="queue-down-btn" ${index === playerQueue.length - 1 ? 'disabled' : ''} 
                        onclick="moveQueueDown(${player.id})">↓</button>
                <button class="queue-remove-btn" onclick="removeFromQueue(${player.id})">✕</button>
            </div>
        `;
        queueContainer.appendChild(queueElement);
    });
}

// Queue management functions
function moveQueueUp(playerId) {
    const index = playerQueue.findIndex(p => p.id === playerId);
    if (index > 0) {
        [playerQueue[index], playerQueue[index - 1]] = [playerQueue[index - 1], playerQueue[index]];
        renderQueue();
    }
}

function moveQueueDown(playerId) {
    const index = playerQueue.findIndex(p => p.id === playerId);
    if (index >= 0 && index < playerQueue.length - 1) {
        [playerQueue[index], playerQueue[index + 1]] = [playerQueue[index + 1], playerQueue[index]];
        renderQueue();
    }
}

// Enhanced add to queue function
function addToQueue(playerId) {
    const player = allPlayers.find(p => p.id === playerId);
    if (player && !player.drafted && !playerQueue.some(p => p.id === playerId)) {
        playerQueue.push(player);
        renderQueue();
    }
}

// Enhanced remove from queue function  
function removeFromQueue(playerId) {
    playerQueue = playerQueue.filter(p => p.id !== playerId);
    renderQueue();
}

// Setup event listeners
function setupEventListeners() {
    // Position filters
    document.querySelectorAll('.pos-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.pos-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            filterByPosition(e.target.dataset.pos);
        });
    });
    
    // Search functionality
    const searchInput = document.querySelector('.search-input');
    searchInput.addEventListener('input', (e) => {
        filterBySearch(e.target.value);
    });
    
    // Board controls
    document.querySelectorAll('.control-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.control-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            const filterText = e.target.textContent.toLowerCase();
            let filter = 'all';
            if (filterText === 'available') filter = 'available';
            else if (filterText === 'drafted') filter = 'drafted';
            
            filterByAvailability(filter);
        });
    });
    
    // Modal close on overlay click
    document.getElementById('playerModal').addEventListener('click', (e) => {
        if (e.target.id === 'playerModal') {
            closePlayerModal();
        }
    });
    
    document.getElementById('settingsModal').addEventListener('click', (e) => {
        if (e.target.id === 'settingsModal') {
            closeSettingsModal();
        }
    });
}

// Current filter states
let currentPositionFilter = 'all';
let currentAvailabilityFilter = 'all';
let currentSearchTerm = '';

// Apply all filters together
function applyFilters() {
    let filtered = [...allPlayers];
    
    // Apply position filter
    if (currentPositionFilter !== 'all') {
        filtered = filtered.filter(player => player.position === currentPositionFilter);
    }
    
    // Apply availability filter
    if (currentAvailabilityFilter === 'available') {
        filtered = filtered.filter(player => !player.drafted);
    } else if (currentAvailabilityFilter === 'drafted') {
        filtered = filtered.filter(player => player.drafted);
    }
    
    // Apply search filter
    if (currentSearchTerm) {
        const term = currentSearchTerm.toLowerCase();
        filtered = filtered.filter(player => 
            player.name.toLowerCase().includes(term) ||
            player.team.toLowerCase().includes(term) ||
            player.position.toLowerCase().includes(term)
        );
    }
    
    filteredPlayers = filtered;
    renderPlayers();
}

// Filter functions
function filterByPosition(position) {
    currentPositionFilter = position;
    applyFilters();
}

function filterBySearch(searchTerm) {
    currentSearchTerm = searchTerm;
    applyFilters();
}

function filterByAvailability(filter) {
    currentAvailabilityFilter = filter;
    applyFilters();
}

// Auto-draft functionality (for simulation)
function autoDraft() {
    // First try to draft from queue
    const availableQueuedPlayer = playerQueue.find(p => !p.drafted);
    if (availableQueuedPlayer) {
        draftPlayer(availableQueuedPlayer.id); // Use direct draft function to avoid timer conflicts
        return;
    }
    
    // Otherwise draft best available player
    const availablePlayers = allPlayers.filter(p => !p.drafted);
    if (availablePlayers.length > 0) {
        const topPlayer = availablePlayers[0]; // Already sorted by fantasy score
        draftPlayer(topPlayer.id); // Use direct draft function to avoid timer conflicts
    }
}

// Quick draft from queue
function draftFromQueue() {
    if (playerQueue.length > 0) {
        const nextPlayer = playerQueue[0];
        if (!nextPlayer.drafted) {
            draftPlayerWithTimer(nextPlayer.id);
        }
    }
}

// Draft timer functions
function startDraftTimer() {
    // Stop any existing timer first
    stopDraftTimer();
    
    // In multiplayer, only start timer if it's my turn
    if (isMultiplayer && !isMyTurn()) {
        updateTimerDisplay();
        return;
    }
    
    timeRemaining = PICK_TIME;
    updateTimerDisplay();
    
    draftTimer = setInterval(() => {
        timeRemaining--;
        updateTimerDisplay();
        
        // Save timer state for multiplayer
        if (isMultiplayer) {
            saveDraftState();
        }
        
        if (timeRemaining <= 0) {
            // Stop the timer and auto-draft best available player
            stopDraftTimer();
            if (!isMultiplayer || isMyTurn()) {
                autoDraft();
            }
        }
    }, 1000);
}

function stopDraftTimer() {
    if (draftTimer) {
        clearInterval(draftTimer);
        draftTimer = null;
    }
}

function updateTimerDisplay() {
    const clockElement = document.querySelector('.clock-time');
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    clockElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    // Change color based on time remaining
    const clockContainer = document.querySelector('.draft-clock');
    if (timeRemaining <= 0) {
        clockContainer.style.background = '#ff4757';
        clockContainer.style.animation = 'pulse 0.3s infinite';
        clockElement.textContent = '0:00';
    } else if (timeRemaining <= 10) {
        clockContainer.style.background = '#ff4757';
        clockContainer.style.animation = 'pulse 0.5s infinite';
    } else if (timeRemaining <= 30) {
        clockContainer.style.background = '#ffa502';
        clockContainer.style.animation = 'pulse 1s infinite';
    } else {
        clockContainer.style.background = '#2ed573';
        clockContainer.style.animation = 'none';
    }
}

// Enhanced draft player function with timer
function draftPlayerWithTimer(playerId) {
    stopDraftTimer();
    draftPlayer(playerId);
    // Timer will be restarted automatically in advanceDraft()
}

// Update the existing draft function calls to use timer
function enhanceExistingDraftCalls() {
    // Update all draft button clicks to use the timer version
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('draft-quick-btn') || 
            e.target.id === 'draftPlayerBtn') {
            stopDraftTimer();
            setTimeout(() => startDraftTimer(), 1000); // Give 1 second delay before next timer
        }
    });
}

// Team management functions
function getTeamOnClock() {
    if (totalPicks > TOTAL_TEAMS * ROUNDS) return null;
    const currentDraftPick = draftOrder[totalPicks - 1];
    return teams[currentDraftPick.team - 1];
}

function getPositionCounts(teamRoster) {
    const counts = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
    teamRoster.forEach(player => {
        if (counts.hasOwnProperty(player.position)) {
            counts[player.position]++;
        }
    });
    return counts;
}

// Export/Import draft functionality
function exportDraft() {
    const draftData = {
        teams: teams,
        draftedPlayers: draftedPlayers,
        recentPicks: recentPicks,
        currentRound: currentRound,
        currentPick: currentPick,
        totalPicks: totalPicks
    };
    
    const dataStr = JSON.stringify(draftData, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fantasy_basketball_draft.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function importDraft(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const draftData = JSON.parse(e.target.result);
            
            // Restore draft state
            teams = draftData.teams || teams;
            recentPicks = draftData.recentPicks || [];
            currentRound = draftData.currentRound || 1;
            currentPick = draftData.currentPick || 1;
            totalPicks = draftData.totalPicks || 1;
            
            // Update player drafted status
            allPlayers.forEach(player => {
                const draftedPlayer = draftData.draftedPlayers?.find(dp => dp.id === player.id);
                if (draftedPlayer) {
                    player.drafted = true;
                    player.draftedBy = draftedPlayer.draftedBy;
                    player.draftedAt = draftedPlayer.draftedAt;
                }
            });
            
            // Re-render everything
            applyFilters();
            renderTeams();
            renderDraftOrder();
            renderRecentPicks();
            renderQueue();
            updateDraftInfo();
            
        } catch (error) {
            alert('Error importing draft data: ' + error.message);
        }
    };
    reader.readAsText(file);
}

// Handle file import from settings
function handleImportFile(input) {
    if (input.files && input.files[0]) {
        importDraft(input.files[0]);
        input.value = ''; // Reset file input
    }
}

// Reset draft function
function resetDraft() {
    if (!confirm('Are you sure you want to reset the entire draft? This cannot be undone.')) {
        return;
    }
    
    // Reset all player states
    allPlayers.forEach(player => {
        player.drafted = false;
        player.draftedBy = null;
        player.draftedAt = null;
    });
    
    // Reset teams
    teams.forEach(team => {
        team.roster = [];
        team.picks = 0;
    });
    
    // Reset draft state
    currentRound = 1;
    currentPick = 1;
    totalPicks = 1;
    recentPicks = [];
    playerQueue = [];
    
    // Reset timer
    stopDraftTimer();
    startDraftTimer();
    
    // Re-render everything
    applyFilters();
    renderTeams();
    renderDraftOrder();
    renderRecentPicks();
    renderQueue();
    updateDraftInfo();
    
    alert('Draft has been reset!');
}

// Reset draft with new format
function resetDraftWithNewFormat(newTeamCount, newRoundCount, isSnakeDraft) {
    // Update global variables
    TOTAL_TEAMS = newTeamCount;
    ROUNDS = newRoundCount;
    
    // For now, we'll recreate the teams array
    const teamNames = [
        'Team Alpha', 'Team Beta', 'Team Gamma', 'Team Delta',
        'Team Echo', 'Team Foxtrot', 'Team Golf', 'Team Hotel',
        'Team India', 'Team Juliet', 'Team Kilo', 'Team Lima',
        'Team Mike', 'Team November', 'Team Oscar', 'Team Papa'
    ];
    
    teams = teamNames.slice(0, newTeamCount).map((name, index) => ({
        id: index + 1,
        name: name,
        roster: [],
        picks: 0
    }));
    
    // Reset all players
    allPlayers.forEach(player => {
        player.drafted = false;
        player.draftedBy = null;
        player.draftedAt = null;
    });
    
    // Regenerate draft order with new format
    draftOrder = [];
    for (let round = 1; round <= newRoundCount; round++) {
        if (isSnakeDraft && round % 2 === 0) {
            // Even rounds: reverse order for snake draft
            for (let team = newTeamCount; team >= 1; team--) {
                draftOrder.push({ round, pick: draftOrder.length + 1, team });
            }
        } else {
            // Odd rounds or linear draft: normal order
            for (let team = 1; team <= newTeamCount; team++) {
                draftOrder.push({ round, pick: draftOrder.length + 1, team });
            }
        }
    }
    
    // Reset draft state
    currentRound = 1;
    totalPicks = 1;
    recentPicks = [];
    playerQueue = [];
    
    // Reset timer
    stopDraftTimer();
    startDraftTimer();
    
    // Re-render everything
    applyFilters();
    renderTeams();
    renderDraftOrder();
    renderRecentPicks();
    renderQueue();
    updateDraftInfo();
}

// Add position rankings
function addPositionRankings() {
    const positions = ['PG', 'SG', 'SF', 'PF', 'C'];
    
    positions.forEach(pos => {
        const positionPlayers = allPlayers.filter(p => p.position === pos);
        positionPlayers.forEach((player, index) => {
            player.positionRank = index + 1;
        });
    });
    
    // Re-render to show position ranks
    applyFilters();
}

// Initialize timer on first load
function initializeDraftTimer() {
    startDraftTimer();
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closePlayerModal();
        closeSettingsModal();
    } else if (e.key === ' ' && !document.querySelector('.search-input:focus')) {
        // Spacebar to auto-draft (when not typing in search)
        e.preventDefault();
        autoDraft();
    } else if (e.key === 'Enter' && document.querySelector('.search-input:focus')) {
        // Enter to draft first available player in search results
        const firstAvailable = filteredPlayers.find(p => !p.drafted);
        if (firstAvailable) {
            draftPlayerWithTimer(firstAvailable.id);
        }
    }
});

// Cross-device multiplayer sync functions using WebSocket
function initializeWebSocket() {
    if (!isMultiplayer || !draftRoomId) return;
    
    console.log('Connecting to WebSocket server...', WS_URL);
    ws = new WebSocket(WS_URL);
    
    ws.onopen = () => {
        console.log('WebSocket connected');
        wsConnected = true;
        updateConnectionStatus(true);
        
        // Join the room
        console.log('Sending join message:', { roomId: draftRoomId, teamId: myTeamId, playerName: playerName });
        sendWebSocketMessage({
            type: 'join',
            roomId: draftRoomId,
            teamId: myTeamId,
            playerName: playerName
        });
        
        // Clear any reconnect timer
        if (wsReconnectTimer) {
            clearTimeout(wsReconnectTimer);
            wsReconnectTimer = null;
        }
    };
    
    ws.onmessage = (event) => {
        try {
            const message = JSON.parse(event.data);
            console.log('RAW WebSocket message received:', message);
            handleWebSocketMessage(message);
        } catch (error) {
            console.error('Error parsing WebSocket message:', error);
        }
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        wsConnected = false;
        updateConnectionStatus(false);
    };
    
    ws.onclose = () => {
        console.log('WebSocket disconnected');
        wsConnected = false;
        updateConnectionStatus(false);
        
        // Attempt to reconnect after 3 seconds
        if (isMultiplayer && draftRoomId) {
            wsReconnectTimer = setTimeout(() => {
                console.log('Attempting to reconnect...');
                initializeWebSocket();
            }, 3000);
        }
    };
}

function sendWebSocketMessage(message) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
    } else {
        console.warn('WebSocket not connected, cannot send message:', message);
    }
}

function handleWebSocketMessage(message) {
    console.log('Received WebSocket message:', message);
    
    switch (message.type) {
        case 'joined':
            // Successfully joined room - update waiting room with current players
            console.log('Joined room, current players:', message.players);
            if (message.players) {
                updateWaitingRoomStatus(message.players);
            }
            break;
            
        case 'presence':
            // Player presence update (join/leave)
            console.log('Presence update:', message.players);
            if (message.players) {
                updateWaitingRoomStatus(message.players);
            }
            break;
            
        case 'state':
            // Full state sync from server
            loadDraftStateFromMessage(message.state);
            break;
            
        case 'pick':
            // Another player made a pick
            if (message.teamId !== myTeamId) {
                loadDraftStateFromMessage(message.state);
            }
            break;
            
        case 'start':
            // Draft was started by another player
            console.log('Received START message, checking if I need to join draft...');
            const draftContainer = document.getElementById('draftContainer');
            const waitingRoom = document.getElementById('waitingRoom');
            
            // If we're still in the waiting room, join the draft
            if (waitingRoom && waitingRoom.style.display !== 'none') {
                console.log('I am in waiting room, joining draft now!');
                startDraftFromRemote(message.state);
            } else {
                console.log('Already in draft, just syncing state');
                loadDraftStateFromMessage(message.state);
            }
            break;
            
        case 'sync':
            // Periodic sync from server
            loadDraftStateFromMessage(message.state);
            break;
            
        case 'playerJoined':
            // Another player joined the room
            updateWaitingRoomStatus(message.players);
            break;
            
        case 'playerLeft':
            // Another player left the room
            updateWaitingRoomStatus(message.players);
            break;
            
        case 'player_left':
            // Another player left the room (alternate format)
            console.log('Player left:', message.playerName);
            break;
            
        case 'error':
            console.error('Server error:', message.message);
            break;
    }
}

function loadDraftStateFromMessage(draftState) {
    if (!draftState) return;
    
    console.log('Loading draft state from message:', draftState);
    
    // Update global state
    if (draftState.allPlayers) {
        allPlayers = draftState.allPlayers;
        filteredPlayers = [...allPlayers];
    }
    if (draftState.teams) teams = draftState.teams;
    if (draftState.recentPicks) recentPicks = draftState.recentPicks;
    if (draftState.currentRound) currentRound = draftState.currentRound;
    if (draftState.totalPicks) totalPicks = draftState.totalPicks;
    if (draftState.draftOrder) draftOrder = draftState.draftOrder;
    if (draftState.timeRemaining !== undefined) timeRemaining = draftState.timeRemaining;
    
    // Update team names if they exist
    if (draftState.player1Name && teams[0]) teams[0].name = draftState.player1Name;
    if (draftState.player2Name && teams[1]) teams[1].name = draftState.player2Name;
    
    console.log('Updated state - totalPicks:', totalPicks, 'currentRound:', currentRound, 'teams:', teams.map(t => ({name: t.name, picks: t.roster?.length || 0})));
    
    // Re-render if we're in the draft interface
    const draftContainer = document.getElementById('draftContainer');
    if (draftContainer && draftContainer.style.display === 'block') {
        applyFilters();
        renderTeams();
        renderDraftOrder();
        renderRecentPicks();
        renderQueue();
        updateDraftInfo();
        updateTimerDisplay();
        console.log('Re-rendered draft interface with synced state');
    }
}

function startDraftFromRemote(draftState) {
    console.log('Starting draft from remote, received state:', draftState);
    console.log('My name:', playerName, 'My team:', myTeamId);
    console.log('Received team names:', draftState.player1Name, draftState.player2Name);
    
    // Hide waiting room and show draft
    document.getElementById('waitingRoom').style.display = 'none';
    document.getElementById('draftContainer').style.display = 'block';
    
    // Clear waiting room interval if it exists
    if (waitingRoomInterval) {
        clearInterval(waitingRoomInterval);
        waitingRoomInterval = null;
    }
    
    // Initialize teams with the correct names from the host
    teams = [
        { id: 1, name: draftState.player1Name || 'Player 1', roster: [], picks: 0 },
        { id: 2, name: draftState.player2Name || 'Player 2', roster: [], picks: 0 }
    ];
    
    console.log('Initialized teams from remote:', teams.map(t => t.name));
    
    // Set multiplayer settings
    TOTAL_TEAMS = 2;
    isMultiplayer = true;
    
    // Load the full draft state
    if (draftState.allPlayers) allPlayers = draftState.allPlayers;
    if (draftState.teams) {
        // Only copy roster data, preserve the names we just set
        teams[0].roster = draftState.teams[0]?.roster || [];
        teams[0].picks = draftState.teams[0]?.picks || 0;
        teams[1].roster = draftState.teams[1]?.roster || [];
        teams[1].picks = draftState.teams[1]?.picks || 0;
    }
    if (draftState.recentPicks) recentPicks = draftState.recentPicks;
    if (draftState.currentRound) currentRound = draftState.currentRound;
    if (draftState.totalPicks) totalPicks = draftState.totalPicks;
    if (draftState.draftOrder) draftOrder = draftState.draftOrder;
    else generateDraftOrder(); // Generate if not provided
    if (draftState.timeRemaining !== undefined) timeRemaining = draftState.timeRemaining;
    
    filteredPlayers = [...allPlayers];
    
    console.log('Final teams after loading state:', teams.map(t => ({name: t.name, picks: t.roster.length})));
    
    // Render everything
    renderAll();
    
    // Start the draft timer
    startDraftTimer();
    
    startMultiplayerSync();
}

function updateConnectionStatus(connected) {
    // You can add a connection status indicator to the UI here
    // For example, a small green/red dot in the header
    const statusIndicator = document.getElementById('connectionStatus');
    if (statusIndicator) {
        statusIndicator.className = connected ? 'connected' : 'disconnected';
        statusIndicator.title = connected ? 'Connected' : 'Reconnecting...';
    }
}

function updateWaitingRoomStatus(players) {
    console.log('Updating waiting room with players:', players);
    
    // Update waiting room player status based on WebSocket data
    for (let teamId = 1; teamId <= 2; teamId++) {
        const playerStatus = document.getElementById(`player${teamId}Status`);
        if (playerStatus) {
            const indicator = playerStatus.querySelector('.status-indicator');
            const text = playerStatus.querySelector('.status-text');
            
            // Look for player with this teamId
            const player = players.find(p => p.teamId === teamId);
            if (player) {
                // Player is connected - use playerName or name
                const name = player.playerName || player.name || `Player ${teamId}`;
                indicator.classList.add('connected');
                text.textContent = `Player ${teamId}: ${name}`;
                console.log(`Player ${teamId} connected: ${name}`);
                
                // Store other player's name
                if (teamId !== myTeamId) {
                    otherPlayerName = name;
                    console.log('Set otherPlayerName:', otherPlayerName);
                }
            } else {
                // Player not connected
                indicator.classList.remove('connected');
                text.textContent = `Player ${teamId}: Not joined`;
                console.log(`Player ${teamId} not connected`);
            }
        }
    }
    
    // Update start button based on connected players and host status
    const startBtn = document.getElementById('startDraftBtn');
    const roomStatus = document.querySelector('.room-status');
    
    if (startBtn) {
        if (players.length >= 2) {
            if (isRoomHost) {
                // Host can start the draft
                startBtn.disabled = false;
                startBtn.textContent = 'Start Draft';
                startBtn.style.display = 'block';
                if (roomStatus) {
                    roomStatus.textContent = 'Both players connected! Ready to start.';
                }
                console.log('Both players connected - start button enabled for host');
            } else {
                // Non-host waits for host to start
                startBtn.disabled = true;
                startBtn.textContent = `Waiting for ${otherPlayerName || 'host'} to start...`;
                startBtn.style.display = 'block';
                if (roomStatus) {
                    roomStatus.textContent = `Waiting for ${otherPlayerName || 'host'} to start the draft...`;
                }
                console.log('Both players connected - waiting for host to start');
            }
        } else {
            startBtn.disabled = true;
            startBtn.textContent = 'Waiting for Player 2...';
            if (roomStatus) {
                roomStatus.textContent = 'Waiting for your partner to join...';
            }
            console.log(`Only ${players.length} player(s) connected`);
        }
    }
}

async function saveDraftState() {
    if (isMultiplayer && wsConnected) {
        const draftState = {
            allPlayers: allPlayers,
            teams: teams,
            recentPicks: recentPicks,
            currentRound: currentRound,
            totalPicks: totalPicks,
            draftOrder: draftOrder,
            timeRemaining: timeRemaining,
            lastUpdated: Date.now(),
            player1Name: teams[0]?.name || 'Player 1',
            player2Name: teams[1]?.name || 'Player 2',
            roomId: draftRoomId
        };
        
        sendWebSocketMessage({
            type: 'state',
            roomId: draftRoomId,
            teamId: myTeamId,
            state: draftState
        });
        
        console.log('Draft state sent via WebSocket');
    }
}

async function loadDraftState() {
    // WebSocket handles state loading automatically via messages
    // This function is kept for compatibility but doesn't need to do anything
    return null;
}

async function createDraftRoom() {
    // Generate a simple room ID
    const roomId = 'room_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    console.log('Draft room created with ID:', roomId);
    return roomId;
}

function startMultiplayerSync() {
    if (isMultiplayer) {
        // Initialize WebSocket connection
        initializeWebSocket();
        
        // Clear any existing polling interval (WebSocket replaces polling)
        if (syncInterval) {
            clearInterval(syncInterval);
            syncInterval = null;
        }
    }
}

// Setup screen functions
async function showSetupScreen() {
    // Check if we have URL parameters for direct entry
    const urlParams = new URLSearchParams(window.location.search);
    const teamParam = urlParams.get('team');
    const nameParam = urlParams.get('name');
    const roomParam = urlParams.get('room');
    
    if (teamParam && nameParam && roomParam) {
        // Check if name is placeholder - if so, prompt for real name
        let actualName = decodeURIComponent(nameParam);
        if (actualName === 'PARTNER_NAME_HERE') {
            actualName = prompt('Enter your name:');
            if (!actualName || !actualName.trim()) {
                alert('Name is required to join the draft');
                return;
            }
            actualName = actualName.trim();
            
            // Update the URL with the real name
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.set('name', encodeURIComponent(actualName));
            window.history.replaceState({}, '', newUrl.toString());
        }
        
        // Join the waiting room instead of going directly to draft
        isMultiplayer = true;
        currentPlayerTeam = parseInt(teamParam);
        myTeamId = currentPlayerTeam;
        playerName = actualName;
        draftRoomId = roomParam;
        
        // Show waiting room for URL joiners too
        const currentUrl = window.location.href;
        const shareUrl = generateShareUrl(roomParam, currentPlayerTeam === 1 ? 2 : 1);
        showWaitingRoom(actualName, shareUrl, currentUrl);
    } else {
        // Show setup screen
        document.getElementById('setupContainer').style.display = 'flex';
        document.getElementById('multiplayerSetup').style.display = 'none';
        document.getElementById('draftContainer').style.display = 'none';
    }
}

function startSinglePlayer() {
    isMultiplayer = false;
    document.getElementById('setupContainer').style.display = 'none';
    document.getElementById('draftContainer').style.display = 'block';
    initializeDraft();
}

function showMultiplayerSetup() {
    document.getElementById('setupContainer').style.display = 'none';
    document.getElementById('multiplayerSetup').style.display = 'flex';
}

function showMainSetup() {
    document.getElementById('multiplayerSetup').style.display = 'none';
    document.getElementById('setupContainer').style.display = 'flex';
}

async function joinAsPlayer(playerNumber) {
    const nameInput = document.getElementById(`player${playerNumber}Name`);
    const playerNameValue = nameInput.value.trim();
    
    if (!playerNameValue) {
        alert('Please enter your name');
        return;
    }
    
    // Show loading message
    const joinBtn = event.target;
    const originalText = joinBtn.textContent;
    joinBtn.textContent = 'Creating room...';
    joinBtn.disabled = true;
    
    try {
        // Create a new draft room
        const roomId = await createDraftRoom();
        
        // Mark this player as the room host
        isRoomHost = true;
        console.log('This player is the room host');
        
        // Generate URL for this player
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('team', playerNumber.toString());
        currentUrl.searchParams.set('name', encodeURIComponent(playerNameValue));
        currentUrl.searchParams.set('room', roomId);
        
        // Generate share URL for partner
        const shareUrl = generateShareUrl(roomId, playerNumber === 1 ? 2 : 1);
        
        // Show waiting room instead of immediately starting
        showWaitingRoom(playerNameValue, shareUrl, currentUrl.toString());
        
    } catch (error) {
        console.error('Error creating room:', error);
        joinBtn.textContent = originalText;
        joinBtn.disabled = false;
        alert('Error creating room. Please try again.');
    }
}

function generateShareUrl(roomId, otherPlayerNumber) {
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('team', otherPlayerNumber.toString());
    shareUrl.searchParams.set('name', 'PARTNER_NAME_HERE');
    shareUrl.searchParams.set('room', roomId);
    return shareUrl.toString();
}

function showShareInstructions(playerName, shareUrl) {
    alert(`Welcome ${playerName}! 

Room created! Send this link to your partner on their device:

${shareUrl}

Tell them to replace PARTNER_NAME_HERE with their actual name.

Click OK to start your draft!`);
}

function showWaitingRoom(playerNameParam, shareUrl, playerUrl) {
    // Hide setup screens and show waiting room
    document.getElementById('setupContainer').style.display = 'none';
    document.getElementById('multiplayerSetup').style.display = 'none';
    document.getElementById('waitingRoom').style.display = 'flex';
    
    // Set player name and share link
    document.getElementById('waitingPlayerName').textContent = playerNameParam;
    document.getElementById('shareLink').value = shareUrl;
    
    // Extract player team and room from URL for status updates
    const urlParams = new URL(playerUrl).searchParams;
    currentPlayerTeam = parseInt(urlParams.get('team') || '1');
    myTeamId = currentPlayerTeam;
    draftRoomId = urlParams.get('room');
    isMultiplayer = true;
    
    // IMPORTANT: Set the global playerName variable
    playerName = playerNameParam;
    console.log('Set global playerName:', playerName);
    
    // Store the player URL for later use
    window.waitingRoomData = {
        playerUrl: playerUrl,
        playerName: playerNameParam,
        shareUrl: shareUrl
    };
    
    // Initialize player status display
    initializePlayerStatus();
    
    // Initialize WebSocket connection
    initializeWebSocket();
}

function initializePlayerStatus() {
    // Reset all player status indicators
    for (let i = 1; i <= 2; i++) {
        const playerStatus = document.getElementById(`player${i}Status`);
        if (playerStatus) {
            const indicator = playerStatus.querySelector('.status-indicator');
            const text = playerStatus.querySelector('.status-text');
            
            if (i === currentPlayerTeam) {
                // Current player is connected
                indicator.classList.add('connected');
                text.textContent = `Player ${i}: ${playerName}`;
            } else {
                // Other player not yet connected
                indicator.classList.remove('connected');
                text.textContent = `Player ${i}: Not joined`;
            }
        }
    }
}

function copyShareLink() {
    const shareLink = document.getElementById('shareLink');
    const copyBtn = document.querySelector('.copy-btn');
    
    shareLink.select();
    shareLink.setSelectionRange(0, 99999); // For mobile devices
    
    navigator.clipboard.writeText(shareLink.value).then(() => {
        copyBtn.textContent = 'Copied!';
        copyBtn.classList.add('copied');
        
        setTimeout(() => {
            copyBtn.textContent = 'Copy Link';
            copyBtn.classList.remove('copied');
        }, 2000);
    }).catch(() => {
        // Fallback for older browsers
        try {
            document.execCommand('copy');
            copyBtn.textContent = 'Copied!';
            copyBtn.classList.add('copied');
            
            setTimeout(() => {
                copyBtn.textContent = 'Copy Link';
                copyBtn.classList.remove('copied');
            }, 2000);
        } catch (err) {
            alert('Could not copy link. Please select and copy manually.');
        }
    });
}

let waitingRoomInterval = null;

function startWaitingRoomCheck() {
    // No longer needed - WebSocket handles real-time updates
    // Keep for backwards compatibility but don't use polling
    console.log('Waiting room now uses WebSocket for real-time updates');
}

async function checkForOtherPlayer() {
    // No longer needed - WebSocket handles this automatically via playerJoined/playerLeft messages
    // Keep for backwards compatibility
    console.log('Player checking now handled by WebSocket');
}

function startDraftFromWaiting() {
    // Clear the waiting room interval (if any old code set it)
    if (waitingRoomInterval) {
        clearInterval(waitingRoomInterval);
        waitingRoomInterval = null;
    }
    
    console.log('Starting draft from waiting room');
    console.log('My name:', playerName, 'My team:', myTeamId);
    console.log('Other player name:', otherPlayerName);
    
    // Initialize teams array with BOTH player names
    teams = [
        { id: 1, name: myTeamId === 1 ? playerName : (otherPlayerName || 'Player 1'), roster: [], picks: 0 },
        { id: 2, name: myTeamId === 2 ? playerName : (otherPlayerName || 'Player 2'), roster: [], picks: 0 }
    ];
    
    console.log('Teams initialized with names:', teams.map(t => t.name));
    
    // Set multiplayer settings
    TOTAL_TEAMS = 2;
    isMultiplayer = true;
    
    // Hide waiting room and show draft
    document.getElementById('waitingRoom').style.display = 'none';
    document.getElementById('draftContainer').style.display = 'block';
    
    // Generate draft order
    generateDraftOrder();
    
    // Load player data if not already loaded
    if (allPlayers.length === 0) {
        loadPlayerData().then(() => {
            renderAll();
            startDraftTimer();
        });
    } else {
        renderAll();
        startDraftTimer();
    }
    
    // Send start message to other players via WebSocket
    if (wsConnected) {
        const draftState = {
            allPlayers: allPlayers,
            teams: teams,
            recentPicks: recentPicks,
            currentRound: currentRound,
            totalPicks: totalPicks,
            draftOrder: draftOrder,
            timeRemaining: timeRemaining,
            lastUpdated: Date.now(),
            player1Name: teams[0].name,
            player2Name: teams[1].name,
            roomId: draftRoomId,
            draftStarted: true
        };
        
        console.log('Sending start message with teams:', teams.map(t => t.name));
        
        sendWebSocketMessage({
            type: 'start',
            roomId: draftRoomId,
            teamId: myTeamId,
            state: draftState
        });
    }
    
    startMultiplayerSync();
}

// Helper function to render all UI components
function renderAll() {
    applyFilters();
    renderTeams();
    renderDraftOrder();
    renderRecentPicks();
    renderQueue();
    updateDraftInfo();
}

function cancelWaiting() {
    // Clear the waiting room interval
    if (waitingRoomInterval) {
        clearInterval(waitingRoomInterval);
        waitingRoomInterval = null;
    }
    
    // Go back to setup
    document.getElementById('waitingRoom').style.display = 'none';
    document.getElementById('setupContainer').style.display = 'flex';
}

function joinFromRoomLink() {
    const roomLinkInput = document.getElementById('roomLinkInput');
    const roomLink = roomLinkInput.value.trim();
    
    if (!roomLink) {
        alert('Please paste a room link');
        return;
    }
    
    try {
        // Extract parameters from the room link
        const url = new URL(roomLink);
        const urlParams = new URLSearchParams(url.search);
        const team = urlParams.get('team');
        const room = urlParams.get('room');
        
        if (!team || !room) {
            throw new Error('Invalid room link');
        }
        
        // Prompt for player name
        const playerName = prompt('Enter your name:');
        if (!playerName || !playerName.trim()) {
            alert('Name is required');
            return;
        }
        
        // Create the join URL
        const joinUrl = new URL(window.location.href);
        joinUrl.searchParams.set('team', team);
        joinUrl.searchParams.set('name', encodeURIComponent(playerName.trim()));
        joinUrl.searchParams.set('room', room);
        
        // Navigate to the draft
        window.location.href = joinUrl.toString();
        
    } catch (error) {
        alert('Invalid room link. Please check the link and try again.');
    }
}

function initializeDraft() {
    initializeTeams();
    
    if (isMultiplayer) {
        loadDraftState();
        startMultiplayerSync();
    }
    
    loadPlayerData();
    setupEventListeners();
    updateDraftInfo();
    enhanceExistingDraftCalls();
    setTimeout(() => {
        if (!isMultiplayer || isMyTurn()) {
            initializeDraftTimer();
        }
    }, 2000); // Start timer after data loads
}

// Enhanced initialization
document.addEventListener('DOMContentLoaded', function() {
    showSetupScreen();
});
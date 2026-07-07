// ============================================
// SMASH ARENA - Online Server
// ============================================
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname)));

// ---- Room Management ----
const rooms = new Map();
const allClients = new Set();

function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
}

function getAvailableRooms() {
    const list = [];
    rooms.forEach((room, code) => {
        if (room.players.length < 2) {
            list.push({
                code,
                hostName: room.players[0] ? room.players[0].name : '???',
                playerCount: room.players.length
            });
        }
    });
    return list;
}

function broadcastRoomList() {
    const list = getAvailableRooms();
    const msg = JSON.stringify({ type: 'room_list', rooms: list });
    allClients.forEach(client => {
        if (client.readyState === 1) client.send(msg);
    });
}

function broadcastToRoom(roomCode, data, excludeWs = null) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const msg = JSON.stringify(data);
    room.players.forEach(p => {
        if (p.ws !== excludeWs && p.ws.readyState === 1) {
            p.ws.send(msg);
        }
    });
}

// ---- WebSocket Handling ----
wss.on('connection', (ws) => {
    let playerRoom = null;
    let playerId = null;
    allClients.add(ws);

    ws.on('message', (raw) => {
        let data;
        try { data = JSON.parse(raw); } catch { return; }

        switch (data.type) {
            case 'list_rooms': {
                ws.send(JSON.stringify({ type: 'room_list', rooms: getAvailableRooms() }));
                break;
            }

            case 'create_room': {
                let code = generateRoomCode();
                while (rooms.has(code)) code = generateRoomCode();
                
                rooms.set(code, {
                    code,
                    players: [{ ws, id: 0, name: data.name || 'Player', char: null, ready: false }],
                    state: 'waiting',
                    hostId: 0
                });
                playerRoom = code;
                playerId = 0;
                ws.send(JSON.stringify({ type: 'room_created', code, playerId: 0 }));
                console.log(`Room ${code} created`);
                broadcastRoomList();
                break;
            }

            case 'join_room': {
                const code = (data.code || '').toUpperCase();
                const room = rooms.get(code);
                if (!room) {
                    ws.send(JSON.stringify({ type: 'error', message: 'ルームが見つかりません' }));
                    return;
                }
                if (room.players.length >= 2) {
                    ws.send(JSON.stringify({ type: 'error', message: 'ルームが満員です' }));
                    return;
                }
                
                playerId = 1;
                room.players.push({ ws, id: 1, name: data.name || 'Player', char: null, ready: false });
                playerRoom = code;
                
                ws.send(JSON.stringify({ type: 'room_joined', code, playerId: 1 }));
                broadcastToRoom(code, { 
                    type: 'player_joined', 
                    playerId: 1,
                    playerCount: room.players.length 
                }, ws);
                console.log(`Player joined room ${code}`);
                broadcastRoomList();
                break;
            }

            case 'select_char': {
                const room = rooms.get(playerRoom);
                if (!room) return;
                const player = room.players.find(p => p.id === playerId);
                if (player) {
                    player.char = data.charId;
                    player.ready = data.locked || false;
                }
                broadcastToRoom(playerRoom, {
                    type: 'char_update',
                    playerId,
                    charId: data.charId,
                    locked: data.locked || false
                }, ws);

                // Check if both ready
                if (room.players.length === 2 && room.players.every(p => p.ready)) {
                    broadcastToRoom(playerRoom, { type: 'both_ready' });
                    ws.send(JSON.stringify({ type: 'both_ready' }));
                }
                break;
            }

            case 'start_battle': {
                const room = rooms.get(playerRoom);
                if (!room || playerId !== room.hostId) return;
                room.state = 'battle';
                broadcastToRoom(playerRoom, { type: 'battle_start' });
                ws.send(JSON.stringify({ type: 'battle_start' }));
                broadcastRoomList();
                break;
            }

            case 'game_input': {
                broadcastToRoom(playerRoom, {
                    type: 'remote_input',
                    playerId,
                    inputs: data.inputs
                }, ws);
                break;
            }

            case 'game_state': {
                broadcastToRoom(playerRoom, {
                    type: 'state_update',
                    state: data.state
                }, ws);
                break;
            }

            case 'game_event': {
                broadcastToRoom(playerRoom, {
                    type: 'game_event',
                    event: data.event
                }, ws);
                break;
            }
        }
    });

    ws.on('close', () => {
        allClients.delete(ws);
        if (playerRoom) {
            const room = rooms.get(playerRoom);
            if (room) {
                room.players = room.players.filter(p => p.ws !== ws);
                if (room.players.length === 0) {
                    rooms.delete(playerRoom);
                    console.log(`Room ${playerRoom} deleted (empty)`);
                } else {
                    broadcastToRoom(playerRoom, { 
                        type: 'player_left', 
                        playerId 
                    });
                }
                broadcastRoomList();
            }
        }
    });

    ws.on('error', (err) => {
        console.error('WebSocket error:', err.message);
    });
});

// ---- Start Server ----
server.listen(PORT, () => {
    const addr = server.address();
    console.log('');
    console.log('  ╔══════════════════════════════════════╗');
    console.log('  ║     SMASH ARENA - Online Server      ║');
    console.log('  ╠══════════════════════════════════════╣');
    console.log(`  ║  Local:   http://localhost:${PORT}       ║`);
    console.log('  ║  Mobile:  Same WiFi → use local IP   ║');
    console.log('  ╚══════════════════════════════════════╝');
    console.log('');

    const os = require('os');
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                console.log(`  Network: http://${net.address}:${PORT}`);
            }
        }
    }
    console.log('');
});

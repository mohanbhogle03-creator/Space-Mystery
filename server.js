const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
app.use(express.static("public"));

const rooms = new Map();
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode() {
  let code;
  do {
    code = Array.from({length:5}, () => CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join("");
  } while (rooms.has(code));
  return code;
}
function publicRoom(room) {
  return {
    code: room.code,
    phase: room.phase,
    players: [...room.players.values()].map(p => ({
      id:p.id, name:p.name, color:p.color, x:p.x, z:p.z, alive:p.alive
    })),
    maxPlayers: 4
  };
}
function emitRoom(room) { io.to(room.code).emit("room:update", publicRoom(room)); }
function cleanName(s) { return String(s || "Crewmate").trim().slice(0,14) || "Crewmate"; }

io.on("connection", socket => {
  socket.on("room:create", ({name, color} = {}, reply = () => {}) => {
    const code = makeCode();
    const room = {code, phase:"lobby", host:socket.id, players:new Map(), tasks:0, impostor:null};
    rooms.set(code, room);
    joinRoom(socket, room, name, color, reply);
  });

  socket.on("room:join", ({code, name, color} = {}, reply = () => {}) => {
    const room = rooms.get(String(code || "").toUpperCase().trim());
    if (!room) return reply({ok:false, error:"Room code not found."});
    if (room.phase !== "lobby") return reply({ok:false, error:"This game has already started."});
    if (room.players.size >= 4) return reply({ok:false, error:"Room is full (maximum 4 players)."});
    joinRoom(socket, room, name, color, reply);
  });

  function joinRoom(sock, room, name, color, reply) {
    if (room.players.size >= 4) return reply({ok:false,error:"Room is full."});
    const player = {
      id:sock.id, name:cleanName(name), color:String(color || "#36c6d8"),
      x:(Math.random()-.5)*4, z:(Math.random()-.5)*4, alive:true
    };
    room.players.set(sock.id, player);
    sock.join(room.code);
    sock.data.roomCode = room.code;
    reply({ok:true, code:room.code, isHost:room.host===sock.id});
    emitRoom(room);
  }

  socket.on("game:start", () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.host !== socket.id || room.players.size < 2 || room.phase !== "lobby") return;
    const ids = [...room.players.keys()];
    room.impostor = ids[Math.floor(Math.random()*ids.length)];
    room.phase = "playing";
    room.tasks = 0;
    emitRoom(room);
    for (const id of ids) io.to(id).emit("game:role", {role:id===room.impostor?"impostor":"crewmate"});
    io.to(room.code).emit("game:message", "Mission started! Complete tasks and watch the crew.");
  });

  socket.on("player:move", ({x,z} = {}) => {
    const room = rooms.get(socket.data.roomCode);
    const p = room && room.players.get(socket.id);
    if (!p || room.phase !== "playing" || !p.alive) return;
    if (Number.isFinite(x) && Number.isFinite(z)) {
      p.x = Math.max(-9, Math.min(9, x));
      p.z = Math.max(-9, Math.min(9, z));
      socket.to(room.code).emit("player:moved", {id:p.id,x:p.x,z:p.z});
    }
  });

  socket.on("task:complete", () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== "playing") return;
    room.tasks++;
    io.to(room.code).emit("game:message", `Crew task progress: ${room.tasks}`);
    if (room.tasks >= room.players.size * 2) {
      room.phase = "ended";
      io.to(room.code).emit("game:message", "Crew wins — all shared tasks completed!");
      emitRoom(room);
    }
  });

  socket.on("meeting:call", () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== "playing") return;
    io.to(room.code).emit("meeting:open", {caller:room.players.get(socket.id)?.name || "A player"});
  });
  socket.on("meeting:vote", ({target} = {}) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== "playing" || !room.players.has(target)) return;
    const victim = room.players.get(target);
    victim.alive = false;
    io.to(room.code).emit("game:message", `${victim.name} was sent to the observation deck.`);
    const alive = [...room.players.values()].filter(p=>p.alive);
    if (target === room.impostor) {
      room.phase = "ended";
      io.to(room.code).emit("game:message", "Crew wins — the impostor was found!");
    } else if (alive.length <= 1) {
      room.phase = "ended";
      io.to(room.code).emit("game:message", "Impostor wins!");
    }
    emitRoom(room);
  });

  socket.on("disconnect", () => {
    const code = socket.data.roomCode;
    const room = code && rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    if (!room.players.size) rooms.delete(code);
    else {
      if (room.host === socket.id) room.host = room.players.keys().next().value;
      if (room.phase === "lobby") emitRoom(room);
      else {
        room.phase = "ended";
        io.to(code).emit("game:message", "A player disconnected. This round has ended.");
        emitRoom(room);
      }
    }
  });
});

server.listen(PORT, "0.0.0.0", () => console.log(`Space Mystery running on http://localhost:${PORT}`));

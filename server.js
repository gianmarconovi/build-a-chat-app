import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = 3001;

// Helper for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper function to broadcast JSON data to all open clients
function broadcast(wss, data) {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

// 1. Create the HTTP server
const server = http.createServer((req, res) => {
  if (req.url === '/script.js') {
    const scriptPath = path.join(__dirname, 'public', 'script.js');
    fs.readFile(scriptPath, (err, content) => {
      if (err) {
        res.writeHead(500);
        res.end('Error loading script.js');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      res.end(content);
    });
    return;
  }

  // Default: serve ./public/index.html
  const htmlPath = path.join(__dirname, 'public', 'index.html');
  fs.readFile(htmlPath, (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end('Error loading index.html');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(content);
  });
});

// 2. Create the WebSocketServer attached to the HTTP server
const wss = new WebSocketServer({ server });

// 3. Register 'connection' listener
wss.on('connection', (socket, req) => {
  // 4. Parse username from query string and broadcast join message
  const username = new URL(req.url, 'http://localhost').searchParams.get('username');

  broadcast(wss, {
    type: 'system',
    text: `${username} joined`,
  });

  // 5. Register 'message' listener to broadcast chat messages
  socket.on('message', (rawData) => {
    try {
      const { username: sender, text } = JSON.parse(rawData.toString());
      broadcast(wss, {
        type: 'chat',
        username: sender,
        text,
      });
    } catch (err) {
      console.error('Invalid JSON received:', err);
    }
  });

  // 6. Register 'close' listener to broadcast leave message
  socket.on('close', () => {
    broadcast(wss, {
      type: 'system',
      text: `${username} left`,
    });
  });
});

// 7. Start the server
server.listen(PORT, () => {
  console.log(`Chat server running at http://localhost:${PORT}`);
});

const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const stripeLib = require('stripe');
const stripe = process.env.STRIPE_SECRET_KEY ? stripeLib(process.env.STRIPE_SECRET_KEY) : null;

const PORT = Number(process.env.PORT) || 3000;
const WS_PORT = Number(process.env.WS_PORT) || Number(process.env.PORT) || 3000;
const ROOT = __dirname;

function stopServer() {
    console.log('Cerrando servidor...');
    wss.close(() => server.close(() => process.exit(0)));
    setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', stopServer);
process.on('SIGTERM', stopServer);

// Endpoint de pago con Stripe (opcional, requiere STRIPE_SECRET_KEY)
function handleStripeCheckout(req, res) {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
        if (!stripe) {
            res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Pago con tarjeta no configurado. Define STRIPE_SECRET_KEY.' }));
            return;
        }
        try {
            const data = JSON.parse(body || '{}');
            const items = (data.items || []).map(it => ({
                price_data: {
                    currency: 'eur',
                    product_data: { name: it.name },
                    unit_amount: Math.round((it.price || 0) * 100)
                },
                quantity: it.quantity || 1
            }));
            const session = await stripe.checkout.sessions.create({
                payment_method_types: ['card'],
                line_items: items,
                mode: 'payment',
                success_url: (data.successUrl || 'http://localhost:3000') + '?pago=ok',
                cancel_url: (data.cancelUrl || 'http://localhost:3000') + '?pago=cancelado'
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ url: session.url }));
        } catch (e) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: e.message }));
        }
    });
}

// Servidor HTTP para archivos estÃ¡ticos
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8'
};

const server = http.createServer((req, res) => {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch (e) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Solicitud no vÃ¡lida');
        return;
    }

    if (req.method === 'POST' && pathname === '/api/checkout') { handleStripeCheckout(req, res); return; }

    if (pathname === '/') pathname = '/index.html';

    // Normaliza la ruta y la limita al directorio del proyecto (evita ../ y %2e%2e)
    const safePath = path.normalize(path.join(ROOT, pathname));
    if (safePath !== ROOT && !safePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Acceso denegado');
        return;
    }

    fs.readFile(safePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('No encontrado');
            return;
        }
        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=60'
        });
        res.end(data);
    });
});

// Servidor WebSocket para comunicaciÃ³n en tiempo real
const wss = new WebSocket.Server({ noServer: true });

let connectedClients = [];

function heartbeat() { this.isAlive = true; }
setInterval(() => {
    for (const ws of connectedClients) {
        if (ws.isAlive === false) { ws.terminate(); continue; }
        ws.isAlive = false;
        try { ws.ping(); } catch (e) { }
    }
}, 30000);

wss.on('connection', (ws) => {
    connectedClients.push(ws);
    ws.isAlive = true;
    ws.on('pong', heartbeat);
    console.log('Cliente conectado. Total:', connectedClients.length);

    // SeÃ±al inmediata para que el cliente pueda saber que el canal estÃ¡ listo.

    ws.on('message', (message) => {
        const text = message.toString();
        if (text.length > 1e6) { console.warn('Mensaje demasiado grande'); return; }
        let data;
        try { data = JSON.parse(text); } catch (e) { console.error('Error parseando mensaje:', e.message); return; }
        if (!data || typeof data !== 'object' || !data.type) { console.warn('Mensaje invalido'); return; }

        // Un pedido de la tienda llega como {type:'newOrder', data:{...}}
        if (data.type === 'newOrder' && data.data) {
            try {
                const ordersFile = require('path').join(__dirname, 'orders.json');
                let orders = [];
                if (require('fs').existsSync(ordersFile)) { try { orders = JSON.parse(require('fs').readFileSync(ordersFile,'utf8')); } catch(e){ orders=[]; } }
                orders.push({ receivedAt: new Date().toISOString(), order: data.data });
                require('fs').writeFileSync(ordersFile, JSON.stringify(orders, null, 2));
            } catch (e) { console.error('No se pudo guardar pedido:', e.message); }
            for (const client of connectedClients) {
                if (client !== ws && client.readyState === WebSocket.OPEN) {
                    try { client.send(JSON.stringify({ type: 'newOrder', data: data.data })); } catch(e){}
                }
            }
            return;
        }

            // Reenviar a todos los clientes conectados
            connectedClients.forEach(client => {
                if (client !== ws && client.readyState === WebSocket.OPEN) {
                    try { client.send(JSON.stringify(data)); } catch(e){}
                }
            });
    });

    ws.on('close', () => {
        connectedClients = connectedClients.filter(c => c !== ws);
        console.log('Cliente desconectado. Total:', connectedClients.length);
    });
});

server.on('upgrade', (req, socket, head) => {
    wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
    });
});

server.listen(PORT, () => {
    console.log(`Servidor HTTP: http://localhost:${PORT}`);
    console.log(`Servidor WebSocket: ws://localhost:${WS_PORT}`);
    console.log('Abre http://localhost:3000 en tu navegador');
});

server.on('error', (e) => {
    console.error('Error del servidor HTTP:', e.message);
    process.exit(1);
});

wss.on('error', (e) => {
    console.error('Error del servidor WebSocket:', e.message);
    process.exit(1);
});

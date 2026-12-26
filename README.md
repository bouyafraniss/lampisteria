# Lampistería · Issam B.

App de gestión de pedidos y tienda online con servidor HTTP + WebSocket en un mismo puerto.

## Estructura

- server.js — Servidor HTTP (estáticos) + WebSocket en el mismo puerto (upgrade). Persiste pedidos en orders.json.
- index.html — Redirección a la app de gestión.
- Lampistería · Gestión.html — App de gestión (pedidos, clientes, WhatsApp/correo).
- Tienda · Lampistería Issam B.html — Tienda online (catálogo, cesta, envío de pedidos).
- package.json — Dependencias (ws) y scripts.
- start.bat — Iniciar en Windows localmente.

## Despliegue en Render (gratis)

1. Crea cuenta en https://render.com (con GitHub).
2. Sube este proyecto a un repositorio GitHub.
3. En Render: **New → Web Service**, conecta el repositorio.
4. Configura:
   - **Runtime:** Node
   - **Build command:** 
pm install
   - **Start command:** 
pm start
5. Render asigna una URL tipo https://tu-servicio.onrender.com.
   - El WebSocket usa el mismo puerto HTTP (wss://...), así que funciona directamente.

### Dominio gratuito

- Render incluye *.onrender.com gratis.
- Si quieres un dominio custom gratuito, usa https://freedns.afraid.org y apunta un CNAME a tu URL de Render.

### Nota del plan free

Render duerme el servicio tras inactividad; la primera carga tarda unos segundos en despertar.

## Ejecutar localmente (Windows)

Doble clic en start.bat o:

`
npm install
npm start
`

Luego abre http://localhost:3000.

## Endpoints

- GET / — Sirve index.html (redirige a gestión).
- WebSocket: mismo host/puerto. Mensajes {type:'newOrder', data:{...}} se persisten en orders.json y se reenvían a los clientes conectados.

## Notas

- Los pedidos se guardan en orders.json (creado automáticamente).
- No hay base de datos externa; todo en archivo JSON local.
- Requiere Node >= 18.

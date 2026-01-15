# Real-Time Chat Backend

Backend completo para sistema de chat en tiempo real con WebSocket nativo, Express, Prisma ORM y SQLite.

## 🚀 Inicio Rápido

```bash
# Instalar dependencias
npm install

# Generar Prisma Client
npm run prisma:generate

# Ejecutar migraciones (crea la base de datos)
npm run prisma:migrate

# Iniciar servidor en desarrollo
npm run dev
```

El servidor estará disponible en `http://localhost:3001`

## 📁 Estructura

```
backend/
├── src/
│   ├── server.ts              # Entry point
│   ├── app.ts                 # Express app
│   ├── websocket/             # WebSocket handlers
│   ├── routes/                # REST API routes
│   ├── controllers/           # Request handlers
│   ├── services/              # Business logic
│   ├── repositories/          # Data access layer
│   ├── middlewares/           # Express middlewares
│   ├── utils/                 # Utilities
│   └── prisma/                # Prisma schema
├── tests/                     # Test files
└── package.json
```

## 🔌 API Endpoints

### Conversations
- `POST /api/conversations` - Crear conversación
- `GET /api/conversations` - Listar conversaciones
- `GET /api/conversations/:id` - Obtener conversación
- `POST /api/conversations/:id/participants` - Agregar participante
- `DELETE /api/conversations/:id/participants/:userId` - Remover participante
- `GET /api/conversations/:id/messages` - Obtener mensajes

### Messages
- `PUT /api/messages/:id` - Editar mensaje
- `DELETE /api/messages/:id` - Eliminar mensaje

## 📡 WebSocket Events

### Cliente → Servidor
- `join` - Unirse a conversación
- `leave` - Salir de conversación
- `message` - Enviar mensaje
- `typing` - Indicador de escritura
- `read` - Marcar como leído

### Servidor → Cliente
- `message` - Nuevo mensaje
- `message_edited` - Mensaje editado
- `message_deleted` - Mensaje eliminado
- `typing` - Usuario escribiendo
- `read_receipt` - Recibo de lectura
- `presence` - Cambio de presencia
- `participant_joined` - Participante unido
- `participant_left` - Participante salió

## 🗄️ Base de Datos

SQLite se usa para facilitar el setup. La base de datos se crea automáticamente en `prisma/dev.db` al ejecutar las migraciones con el comando `npm run prisma:init`. Para ver la base de datos en el navegador, ejecutar el comando `npm run prisma:studio`.


## 🔐 Autenticación

JWT simple para desarrollo. El token debe enviarse en:
- Query param: `?token=...` (WebSocket)
- Header: `Authorization: Bearer ...` (REST API)

## 🧪 Testing

```bash
npm test
```

# Real-Time Chat System

Sistema de chat en tiempo real completo con WebSocket, React y Node.js. Incluye mensajería instantánea, presencia de usuarios, indicadores de escritura, read receipts y más.

## 📋 Tabla de Contenidos

- [Características](#-características)
- [Tecnologías](#-tecnologías)
- [Estructura del Proyecto](#-estructura-del-proyecto)
- [Instalación](#-instalación)
- [Uso](#-uso)
- [API Documentation](#-api-documentation)
- [Testing](#-testing)
- [Arquitectura](#-arquitectura)

## ✨ Características

### Funcionalidades Principales

- ✅ **Chat en Tiempo Real** - Mensajería instantánea con WebSocket
- ✅ **Conversaciones Directas y Grupales** - Soporte para ambos tipos
- ✅ **Presencia de Usuarios** - Estados online/away/offline con "last seen"
- ✅ **Indicadores de Escritura** - Muestra cuando alguien está escribiendo
- ✅ **Read Receipts** - Confirmación de lectura de mensajes
- ✅ **Unread Counts** - Contador de mensajes no leídos
- ✅ **Edición de Mensajes** - Editar mensajes dentro de 15 minutos
- ✅ **Eliminación de Mensajes** - Soft delete con indicador visual
- ✅ **Respuestas a Mensajes** - Sistema de threading/replies
- ✅ **Reconexión Automática** - Reconexión con sincronización de mensajes perdidos
- ✅ **Multi-dispositivo** - Soporte para múltiples conexiones por usuario
- ✅ **Paginación de Mensajes** - Carga eficiente del historial

## 🛠 Tecnologías

### Backend
- **Node.js** + **TypeScript** - Runtime y tipado
- **Express** - Framework web
- **WebSocket (ws)** - Comunicación en tiempo real
- **Prisma** - ORM para base de datos
- **SQLite** - Base de datos
- **Zod** - Validación de esquemas
- **JWT** - Autenticación
- **Vitest** - Testing

### Frontend
- **React 19** - Biblioteca de UI
- **TypeScript** - Tipado estático
- **Vite** - Build tool y dev server
- **Zustand** - Gestión de estado global
- **Tailwind CSS** - Estilos (si está configurado)

## 📁 Estructura del Proyecto

```
realtime-chat/
├── backend/                 # Backend Node.js + Express + WebSocket
│   ├── src/
│   │   ├── server.ts       # Entry point
│   │   ├── app.ts          # Express app
│   │   ├── websocket/      # WebSocket handlers
│   │   ├── routes/        # REST API routes
│   │   ├── controllers/   # Request handlers
│   │   ├── services/       # Business logic
│   │   ├── repositories/   # Data access layer
│   │   └── middlewares/    # Express middlewares
│   ├── prisma/             # Prisma schema y migraciones
│   ├── tests/             # Test files
│   └── README.md          # Documentación del backend
│
├── front/                  # Frontend React + Vite
│   ├── components/        # Componentes React
│   ├── hooks/             # Custom hooks
│   ├── store/             # Estado global (Zustand)
│   ├── services/          # Servicios API
│   ├── src/               # Config y utilidades
│   └── README.md          # Documentación del frontend
│
└── README.md              # Este archivo
```

## 🚀 Instalación

### Prerrequisitos

- Node.js 18+ o superior
- npm
- Git

### Pasos de Instalación

1. **Clonar el repositorio**
```bash
git clone <repository-url>
cd realtime-chat
```

2. **Instalar dependencias del backend**
```bash
cd backend
npm install
cp .env.example .env
```

3. **Configurar base de datos del backend**
```bash
# Generar Prisma Client
npm run prisma:generate

# Ejecutar migraciones (crea la base de datos)
npm run prisma:migrate
```

4. **Instalar dependencias del frontend**
```bash
cd ../front
npm install
```

## 💻 Uso

### Desarrollo

1. **Iniciar el backend**
```bash
cd backend
npm run dev
```

El servidor estará disponible en:
- REST API: `http://localhost:3001`
- WebSocket: `ws://localhost:3001/ws`

2. **Iniciar el frontend** (en otra terminal)
```bash
cd front
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`

### Producción

1. **Build del backend**
```bash
cd backend
npm run build
npm start
```

2. **Build del frontend**
```bash
cd front
npm run build
npm run preview
```

## 📡 API Documentation

### REST API Endpoints

#### Conversations
- `POST /api/conversations` - Crear conversación
- `GET /api/conversations` - Listar conversaciones del usuario
- `GET /api/conversations/:id` - Obtener detalles de conversación
- `PUT /api/conversations/:id` - Actualizar conversación
- `DELETE /api/conversations/:id` - Eliminar conversación
- `POST /api/conversations/:id/participants` - Agregar participante
- `DELETE /api/conversations/:id/participants/:userId` - Remover participante
- `GET /api/conversations/:id/messages` - Obtener mensajes (con paginación)

#### Messages
- `PUT /api/messages/:id` - Editar mensaje (dentro de 15 minutos)
- `DELETE /api/messages/:id` - Eliminar mensaje (soft delete)

### WebSocket Events

#### Cliente → Servidor
```typescript
// Unirse a conversación
{ event: "join", data: { conversationId: "uuid" } }

// Salir de conversación
{ event: "leave", data: { conversationId: "uuid" } }

// Enviar mensaje
{ event: "message", data: { conversationId: "uuid", content: "Hello!", replyToId?: "uuid" } }

// Indicador de escritura
{ event: "typing", data: { conversationId: "uuid", isTyping: boolean } }

// Marcar como leído
{ event: "read", data: { conversationId: "uuid", messageId?: "uuid" } }

// Actualizar presencia
{ event: "presence", data: { status: "online" | "away" | "offline" } }
```

#### Servidor → Cliente
```typescript
// Nuevo mensaje
{ event: "message", data: { id, conversationId, senderId, content, timestamp, ... } }

// Mensaje editado
{ event: "message_edited", data: { messageId, conversationId, content, editedAt } }

// Mensaje eliminado
{ event: "message_deleted", data: { messageId, conversationId } }

// Indicador de escritura
{ event: "typing", data: { conversationId, userId, isTyping } }

// Recibo de lectura
{ event: "read_receipt", data: { messageId, conversationId, userId } }

// Cambio de presencia
{ event: "presence", data: { userId, status, lastSeenAt? } }

// Participante unido/salió
{ event: "participant_joined", data: { userId, conversationId } }
{ event: "participant_left", data: { userId, conversationId } }
```

## 🧪 Testing

### Backend Tests

```bash
cd backend

# Ejecutar todos los tests
npm test

# Ejecutar tests en modo watch
npm run test:watch

# Ejecutar tests E2E
npm run test:e2e
```

### Test Scenarios Implementados

- ✅ `test_message_broadcast` - Verifica transmisión de mensajes entre usuarios
- ✅ `test_typing_indicator` - Verifica indicadores de escritura
- ✅ `test_reconnection_sync` - Verifica sincronización después de reconexión
- ✅ `test_multi_device` - Verifica soporte multi-dispositivo
- ✅ `test_presence_on_disconnect` - Verifica actualización de presencia

## 🏗 Arquitectura

### Backend

- **Arquitectura en capas:**
  - Routes → Controllers → Services → Repositories → Database
- **WebSocket Connection Manager:**
  - Gestión de conexiones multi-dispositivo
  - Rooms por conversación
  - Broadcast eficiente
- **Persistencia:**
  - Prisma ORM con SQLite
  - Migraciones versionadas
  - Soft deletes para mensajes

### Frontend

- **Estado Global:**
  - Zustand store centralizado
  - Separación de concerns
- **WebSocket Hook:**
  - Reconexión automática
  - Sincronización de mensajes
  - Manejo de eventos
- **Componentes:**
  - Componentes funcionales con hooks
  - Optimistic UI updates
  - Manejo de errores

## 🔐 Autenticación

El sistema usa JWT para autenticación:

- **REST API:** Token en header `Authorization: Bearer <token>`
- **WebSocket:** Token en query param `?token=<token>`

Los tokens se almacenan en `localStorage` en el frontend.

## 📊 Base de Datos

- **SQLite** - Base de datos local para desarrollo
- **Prisma Studio** - GUI para visualizar datos: `npm run prisma:studio`
- **Migraciones** - Versionadas y automáticas

### Modelos Principales

- `Conversation` - Conversaciones (direct/group)
- `Participant` - Participantes en conversaciones
- `Message` - Mensajes con soporte para replies, edits, soft deletes
- `UserPresence` - Estado de presencia de usuarios

## 📝 Notas Adicionales

- Los mensajes pueden editarse solo dentro de 15 minutos
- Los mensajes eliminados se muestran como "deleted" (soft delete)
- La presencia se actualiza automáticamente (online → away después de 5 min de inactividad)
- Los read receipts se envían automáticamente al abrir una conversación
- La reconexión sincroniza automáticamente los mensajes perdidos

## 📚 Documentación Adicional

- [Backend README](backend/README.md) - Documentación detallada del backend
- [Frontend README](front/README.md) - Documentación detallada del frontend

## 📄 Licencia

ISC

---



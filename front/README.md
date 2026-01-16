# Real-Time Chat Frontend

Frontend del sistema de chat en tiempo real construido con React, TypeScript, Vite y Zustand.

## 🚀 Inicio Rápido

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev
```

La aplicación estará disponible en `http://localhost:5173` (puerto por defecto de Vite)

## 📁 Estructura del Proyecto

```
front/
├── components/          # Componentes React
│   ├── ChatWindow.tsx           # Ventana principal de chat
│   ├── ConversationList.tsx      # Lista de conversaciones
│   ├── MessageBubble.tsx         # Burbuja de mensaje
│   ├── MessageInput.tsx          # Input para escribir mensajes
│   ├── TypingIndicator.tsx       # Indicador de escritura
│   ├── PresenceIndicator.tsx    # Indicador de presencia
│   └── ...
├── hooks/               # Custom React hooks
│   └── useWebSocket.ts          # Hook para manejo de WebSocket
├── store/               # Estado global (Zustand)
│   └── chatStore.ts            # Store principal del chat
├── services/            # Servicios API
│   └── chat.service.ts         # Servicio de comunicación con backend
├── src/
│   ├── config/          # Configuraciones
│   │   └── api.config.ts       # Configuración de URLs de API
│   ├── services/        # Servicios
│   │   └── auth.service.ts     # Servicio de autenticación
│   └── utils/           # Utilidades
│       ├── dataTransform.util.ts  # Transformación de datos
│       ├── date.util.ts           # Utilidades de fechas
│       └── storage.util.ts        # Manejo de localStorage
├── types/               # Definiciones de tipos TypeScript
│   └── chat.ts                  # Tipos del sistema de chat
└── package.json
```

## 🎨 Características

### Funcionalidades Principales

- ✅ **Chat en Tiempo Real** - Mensajería instantánea con WebSocket
- ✅ **Lista de Conversaciones** - Navegación entre conversaciones
- ✅ **Indicadores de Presencia** - Muestra estado online/offline/away
- ✅ **Indicadores de Escritura** - Muestra cuando alguien está escribiendo
- ✅ **Read Receipts** - Confirmación de lectura de mensajes
- ✅ **Unread Counts** - Contador de mensajes no leídos por conversación
- ✅ **Edición de Mensajes** - Editar mensajes dentro de 15 minutos
- ✅ **Eliminación de Mensajes** - Soft delete con indicador visual
- ✅ **Respuestas a Mensajes** - Sistema de threading/replies
- ✅ **Reconexión Automática** - Reconexión con sincronización de mensajes perdidos

### Componentes Principales

#### ChatWindow
Ventana principal que muestra:
- Header con información del contacto/grupo
- Lista de mensajes con scroll automático
- Input para escribir y enviar mensajes
- Indicadores de presencia y escritura

#### ConversationList
Lista lateral que muestra:
- Todas las conversaciones del usuario
- Último mensaje de cada conversación
- Contador de mensajes no leídos
- Indicadores de presencia

#### MessageBubble
Burbuja de mensaje que muestra:
- Contenido del mensaje
- Timestamp
- Estado de envío (enviando/enviado/leído)
- Read receipts (quién ha leído)
- Opciones de editar/eliminar/responder

## 🔌 Configuración

### Variables de Entorno

El frontend se conecta al backend mediante configuración en `src/config/api.config.ts`:

```typescript
export const API_CONFIG = {
  baseURL: 'http://localhost:3001',
  wsURL: 'ws://localhost:3001/ws',
};
```

Asegúrate de que el backend esté corriendo en el puerto 3001 antes de iniciar el frontend.

## 📦 Scripts Disponibles

- `npm run dev` - Inicia servidor de desarrollo con hot-reload
- `npm run build` - Compila la aplicación para producción
- `npm run preview` - Previsualiza la build de producción

## 🔐 Autenticación

El sistema usa JWT para autenticación. Los tokens se almacenan en `localStorage` y se envían automáticamente en:
- Headers de peticiones REST: `Authorization: Bearer <token>`
- Query params de WebSocket: `?token=<token>`

## 🎯 Estado Global (Zustand)

El estado de la aplicación se maneja con Zustand en `store/chatStore.ts`:

- **Conversaciones** - Lista de todas las conversaciones
- **Mensajes** - Mensajes organizados por conversación
- **Presencia** - Estado de presencia de usuarios
- **Typing** - Estado de escritura por conversación
- **Usuario Actual** - Información del usuario autenticado

## 🔄 WebSocket

El hook `useWebSocket` maneja:
- Conexión y reconexión automática
- Sincronización de mensajes perdidos
- Manejo de eventos en tiempo real
- Reintentos exponenciales en caso de desconexión

### Eventos WebSocket Soportados

**Cliente → Servidor:**
- `join` - Unirse a una conversación
- `leave` - Salir de una conversación
- `message` - Enviar mensaje
- `typing` - Indicar que se está escribiendo
- `read` - Marcar mensajes como leídos
- `presence` - Actualizar estado de presencia

**Servidor → Cliente:**
- `message` - Nuevo mensaje recibido
- `message_edited` - Mensaje editado
- `message_deleted` - Mensaje eliminado
- `typing` - Usuario escribiendo
- `read_receipt` - Recibo de lectura
- `presence` - Cambio de presencia
- `participant_joined` - Participante unido
- `participant_left` - Participante salió

## 🧪 Testing

Para ejecutar tests del frontend (si están implementados):

```bash
npm test
```

## 🔧 Tecnologías Utilizadas

- **React 19** - Biblioteca de UI
- **TypeScript** - Tipado estático
- **Vite** - Build tool y dev server
- **Zustand** - Gestión de estado global
- **WebSocket API** - Comunicación en tiempo real

## 📝 Notas de Desarrollo

### Optimistic UI Updates
El frontend implementa actualizaciones optimistas para mejorar la experiencia de usuario:
- Los mensajes se muestran inmediatamente al enviar
- Se actualizan cuando el servidor confirma la recepción
- Se manejan errores de forma transparente

### Reconexión y Sincronización
- Al reconectar, se sincronizan automáticamente los mensajes perdidos
- Se usa el timestamp del último mensaje conocido para obtener solo los nuevos
- Los mensajes se agregan al store sin duplicados

### Manejo de Presencia
- Detección automática de inactividad (5 minutos) para cambiar a "away"
- Actualización de presencia al cambiar de pestaña/ventana
- Broadcast de cambios de presencia a todos los participantes

# Who Are Ya? Backend · API REST y Panel de Administración

API REST y panel de administración para el juego diario de adivinanza de futbolistas *Who Are Ya?*, desarrollado en Node.js, Express y MongoDB con vistas dinámicas EJS.

- **Documentación de arquitectura:** [DeepWiki - who-are-ya-backend](https://deepwiki.com/eneekoruiz/who-are-ya-backend)

## Propósito y Valor Técnico

Servidor de soporte para la aplicación web de juego diario, encargado de resolver la comparación de atributos de jugadores en tiempo real, almacenar historiales y ofrecer una interfaz web sencilla para la gestión de ligas, equipos y estadísticas.

- **Endpoints REST de Alto Rendimiento:** Rutas optimizadas para consulta pública de futbolistas (`/api/players`), obtención del identificador diario y validación de intentos con feedback de aciertos por categorías (nacionalidad, liga, equipo, posición y edad).
- **Panel de Administración Protegido (`/admin`):** Interfaz web renderizada en servidor mediante plantillas EJS para la curación manual de bases de datos, verificación de jugadores retirados o transferidos y gestión de usuarios administradores.
- **Autenticación por Sesión:** Registro, inicio y cierre de sesión protegidos mediante cookies de sesión HTTP (`express-session`) y hashing seguro de contraseñas con `bcryptjs`.
- **Pipeline de Seeding Automatizado (`npm run seed`):** Script de carga masiva que lee datasets estructurados en JSON (`public/json/fullplayers25.json`), valida su esquema y puebla colecciones indexadas de MongoDB.

## Stack Técnico

- **Entorno de Ejecución:** Node.js 18+, Express
- **Base de Datos & ODM:** MongoDB, Mongoose
- **Vistas & UI de Administración:** EJS (Embedded JavaScript), CSS
- **Seguridad & Sesiones:** `bcryptjs`, `express-session`, `cors`, `dotenv`
- **Testing:** Test runner nativo de Node.js (`node --test`)

## Puesta en Marcha Local

### Prerrequisitos

- Node.js 18+
- Instancia local de MongoDB en ejecución o URI de MongoDB Atlas

### Instalación

```bash
git clone https://github.com/eneekoruiz/who-are-ya-backend.git
cd who-are-ya-backend
npm install
```

### Configuración del Entorno

Crear un archivo `.env` en la raíz copiando `.env.example`:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/who-are-ya
SESSION_SECRET=tu-clave-secreta-para-sesiones
PORT=3000
```

### Carga de Datos y Ejecución

```bash
# Poblar la base de datos con el dataset inicial de jugadores
npm run seed

# Iniciar servidor
npm start
```

### Verificación

```bash
# Comprobar endpoint de salud
curl http://localhost:3000/health

# Ejecutar suite de pruebas unitarias
npm test
```

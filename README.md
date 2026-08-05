# API HTTP de Biblioteca

API construida con Node.js y TypeScript, usando únicamente el módulo nativo
`node:http`, para gestionar libros en memoria. No utiliza Express, frameworks
de enrutamiento, ni base de datos: los libros se almacenan en un arreglo que
se reinicia cada vez que el servidor se detiene.

## Requisitos

- Node.js LTS (>= 20)
- npm

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm run dev
```

El servidor queda disponible en `http://localhost:3000` (o en el puerto que
se indique mediante la variable de entorno `PORT`).

## Verificación y compilación

```bash
npm run check
```

Este comando ejecuta `tsc --noEmit` (chequeo de tipos) y luego `tsc` (compilación
hacia `dist/`).

## Producción local

```bash
npm run build
npm start
```

## Endpoints

| Método | Ruta                       | Propósito                          | Éxito |
|--------|----------------------------|-------------------------------------|-------|
| GET    | /api/health                | Verificar que el servidor responde | 200   |
| GET    | /api/books                 | Listar todos los libros            | 200   |
| GET    | /api/books?author=...      | Filtrar por autor (parcial, sin distinguir mayúsculas) | 200 |
| GET    | /api/books?available=true  | Filtrar por disponibilidad         | 200   |
| GET    | /api/books/:bookId         | Consultar un libro por id          | 200   |
| POST   | /api/books                 | Crear un libro                     | 201   |
| PATCH  | /api/books/:bookId         | Actualizar parcialmente un libro   | 200   |
| DELETE | /api/books/:bookId         | Eliminar un libro                  | 204   |

Ver `docs/endpoints.md` para el detalle completo de contratos y errores.

## Ejemplos

### GET /api/books

```bash
curl -i http://localhost:3000/api/books
```

### POST /api/books

```bash
curl -i -X POST http://localhost:3000/api/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Refactoring","author":"Martin Fowler","publicationYear":1999,"available":true}'
```

### PATCH /api/books/:bookId

```bash
curl -i -X PATCH http://localhost:3000/api/books/1 \
  -H "Content-Type: application/json" \
  -d '{"available":false}'
```

### DELETE /api/books/:bookId

```bash
curl -i -X DELETE http://localhost:3000/api/books/1
```

## Reglas de negocio

- `id` es generado siempre por el servidor; el cliente no puede establecerlo.
- `title` y `author` son obligatorios y no pueden quedar vacíos tras aplicar `trim()`.
- `publicationYear` debe ser un entero entre 1450 y el año actual.
- `available` debe ser un valor booleano.
- `PATCH` exige al menos un campo permitido (`title`, `author`, `publicationYear`, `available`)
  y rechaza cualquier intento de modificar `id`.
- `DELETE` responde `204` sin body.
- Cualquier ruta no reconocida responde `404` en formato JSON.

## Limitaciones

Los datos se almacenan en memoria. Todos los cambios (creaciones, actualizaciones
y eliminaciones) se pierden al reiniciar el servidor.

## Autor

Nombre del estudiante o integrantes.

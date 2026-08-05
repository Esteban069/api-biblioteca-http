```ts
interface Book {
  id: number;
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}
```

```json
{
  "status": "ok",
  "booksInMemory": 2,
  "timestamp": "2026-08-05T20:00:00.000Z"
}
```


| Query param | Tipo    | Descripción                                   |
|-------------|---------|------------------------------------------------|
| `author`    | string  | Búsqueda parcial, sin distinguir mayúsculas.   |
| `available` | boolean | Solo acepta `true` o `false` (texto exacto).   |



```json
{
  "data": [
    { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true }
  ],
  "total": 1
}
```


- `400 VALIDATION_ERROR`: si `available` no es `true` ni `false`.



- `bookId` debe ser un entero positivo (`/^[1-9]\d*$/`).

**Respuesta 200**

```json
{ "data": { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true } }
```

**Errores**

- `400 VALIDATION_ERROR`: id con formato inválido (letras, decimales, cero o negativo).
- `404 BOOK_NOT_FOUND`: id válido pero inexistente.

## POST /api/books

Crea un libro nuevo. El `id` es generado por el servidor; cualquier `id` enviado
por el cliente es ignorado.

**Body requerido**

```json
{
  "title": "Clean Code",
  "author": "Robert C. Martin",
  "publicationYear": 2008,
  "available": true
}
```

**Respuesta 201**

```json
{ "data": { "id": 5, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": true } }
```

**Errores** (`400 VALIDATION_ERROR` o `400 INVALID_JSON`)

- Body ausente, `null`, arreglo, o no es un objeto JSON.
- `title` o `author` ausentes, no son cadenas, o quedan vacíos tras `trim()`.
- `publicationYear` no es entero, o está fuera del rango `[1450, año actual]`.
- `available` no es booleano.
- JSON mal formado en el body.

## PATCH /api/books/:bookId

Actualiza parcialmente un libro existente. Solo se validan y aplican los campos enviados.

**Campos permitidos**: `title`, `author`, `publicationYear`, `available`.

**Body válido de ejemplo**

```json
{ "available": false }
```

**Respuesta 200**

```json
{ "data": { "id": 1, "title": "Clean Code", "author": "Robert C. Martin", "publicationYear": 2008, "available": false } }
```

**Errores**

- `400 VALIDATION_ERROR`: `bookId` con formato inválido.
- `404 BOOK_NOT_FOUND`: libro inexistente.
- `400 VALIDATION_ERROR`: body vacío (`{}`).
- `400 VALIDATION_ERROR`: intento de modificar `id`.
- `400 VALIDATION_ERROR`: propiedades no permitidas en el body.
- `400 VALIDATION_ERROR`: algún campo enviado con tipo o rango inválido.

## DELETE /api/books/:bookId

Elimina un libro existente.

**Respuesta 204**: sin body.

**Errores**

- `400 VALIDATION_ERROR`: `bookId` con formato inválido.
- `404 BOOK_NOT_FOUND`: libro inexistente.

## Rutas no reconocidas

Cualquier combinación de método/ruta no contemplada responde:

**Respuesta 404**

```json
{
  "error": "ROUTE_NOT_FOUND",
  "message": "La ruta solicitada no existe",
  "method": "GET",
  "path": "/api/no-existe"
}
```

## Errores inesperados

**Respuesta 500**

```json
{ "error": "INTERNAL_SERVER_ERROR", "message": "Ocurrió un error interno" }
```

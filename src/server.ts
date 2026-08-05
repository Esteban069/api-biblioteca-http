import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { URL } from "node:url";

interface Book {
  id: number;
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}

interface CreateBookInput {
  title: string;
  author: string;
  publicationYear: number;
  available: boolean;
}

interface UpdateBookInput {
  title?: string;
  author?: string;
  publicationYear?: number;
  available?: boolean;
}

const PORT = Number(process.env.PORT ?? 3000);

const books: Book[] = [
  {
    id: 1,
    title: "Clean Code",
    author: "Robert C. Martin",
    publicationYear: 2008,
    available: true,
  },
  {
    id: 2,
    title: "The Pragmatic Programmer",
    author: "Andrew Hunt y David Thomas",
    publicationYear: 1999,
    available: false,
  },
];

let nextId = books.reduce((max, book) => Math.max(max, book.id), 0) + 1;

function sendJson(
  response: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload, null, 2));
}

function sendNoContent(response: ServerResponse): void {
  response.writeHead(204);
  response.end();
}

function sendValidationError(response: ServerResponse, message: string): void {
  sendJson(response, 400, {
    error: "VALIDATION_ERROR",
    message,
  });
}

function sendBookNotFound(response: ServerResponse): void {
  sendJson(response, 404, {
    error: "BOOK_NOT_FOUND",
    message: "No existe un libro con el identificador solicitado",
  });
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) {
    return {};
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBookId(rawId: string): number | null {
  if (!/^[1-9]\d*$/.test(rawId)) {
    return null;
  }
  return Number(rawId);
}

interface ValidationResult<T> {
  valid: boolean;
  value?: T;
  message?: string | undefined;
}

function validateTitle(value: unknown): ValidationResult<string> {
  if (typeof value !== "string") {
    return { valid: false, message: "El campo title debe ser una cadena de texto" };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { valid: false, message: "El campo title es obligatorio" };
  }
  return { valid: true, value: trimmed };
}

function validateAuthor(value: unknown): ValidationResult<string> {
  if (typeof value !== "string") {
    return { valid: false, message: "El campo author debe ser una cadena de texto" };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { valid: false, message: "El campo author es obligatorio" };
  }
  return { valid: true, value: trimmed };
}

function validatePublicationYear(value: unknown): ValidationResult<number> {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return {
      valid: false,
      message: "El campo publicationYear debe ser un número entero",
    };
  }
  const currentYear = new Date().getFullYear();
  if (value < 1450 || value > currentYear) {
    return {
      valid: false,
      message: `El campo publicationYear debe estar entre 1450 y ${currentYear}`,
    };
  }
  return { valid: true, value };
}

function validateAvailable(value: unknown): ValidationResult<boolean> {
  if (typeof value !== "boolean") {
    return { valid: false, message: "El campo available debe ser un valor booleano" };
  }
  return { valid: true, value };
}

function validateCreateInput(
  body: unknown,
): ValidationResult<CreateBookInput> {
  if (!isPlainObject(body)) {
    return { valid: false, message: "El body debe ser un objeto JSON" };
  }

  const titleResult = validateTitle(body.title);
  if (!titleResult.valid) {
    return { valid: false, message: titleResult.message };
  }

  const authorResult = validateAuthor(body.author);
  if (!authorResult.valid) {
    return { valid: false, message: authorResult.message };
  }

  const yearResult = validatePublicationYear(body.publicationYear);
  if (!yearResult.valid) {
    return { valid: false, message: yearResult.message };
  }

  const availableResult = validateAvailable(body.available);
  if (!availableResult.valid) {
    return { valid: false, message: availableResult.message };
  }

  return {
    valid: true,
    value: {
      title: titleResult.value as string,
      author: authorResult.value as string,
      publicationYear: yearResult.value as number,
      available: availableResult.value as boolean,
    },
  };
}

const PATCHABLE_FIELDS = ["title", "author", "publicationYear", "available"] as const;

function validateUpdateInput(body: unknown): ValidationResult<UpdateBookInput> {
  if (!isPlainObject(body)) {
    return { valid: false, message: "El body debe ser un objeto JSON" };
  }

  const receivedKeys = Object.keys(body);

  if (receivedKeys.length === 0) {
    return { valid: false, message: "Debe enviar al menos un campo para actualizar" };
  }

  if (receivedKeys.includes("id")) {
    return { valid: false, message: "No está permitido modificar el campo id" };
  }

  const unknownKeys = receivedKeys.filter(
    (key) => !PATCHABLE_FIELDS.includes(key as (typeof PATCHABLE_FIELDS)[number]),
  );
  if (unknownKeys.length > 0) {
    return {
      valid: false,
      message: `Los siguientes campos no son válidos: ${unknownKeys.join(", ")}`,
    };
  }

  const update: UpdateBookInput = {};

  if ("title" in body) {
    const result = validateTitle(body.title);
    if (!result.valid) return { valid: false, message: result.message };
    update.title = result.value as string;
  }

  if ("author" in body) {
    const result = validateAuthor(body.author);
    if (!result.valid) return { valid: false, message: result.message };
    update.author = result.value as string;
  }

  if ("publicationYear" in body) {
    const result = validatePublicationYear(body.publicationYear);
    if (!result.valid) return { valid: false, message: result.message };
    update.publicationYear = result.value as number;
  }

  if ("available" in body) {
    const result = validateAvailable(body.available);
    if (!result.valid) return { valid: false, message: result.message };
    update.available = result.value as boolean;
  }

  return { valid: true, value: update };
}

function handleHealth(response: ServerResponse): void {
  sendJson(response, 200, {
    status: "ok",
    booksInMemory: books.length,
    timestamp: new Date().toISOString(),
  });
}

function handleListBooks(
  response: ServerResponse,
  searchParams: URLSearchParams,
): void {
  const authorFilter = searchParams.get("author");
  const availableFilter = searchParams.get("available");

  if (availableFilter !== null && availableFilter !== "true" && availableFilter !== "false") {
    sendValidationError(
      response,
      "El filtro available solo acepta los valores true o false",
    );
    return;
  }

  let result = books;

  if (authorFilter !== null && authorFilter.trim().length > 0) {
    const normalizedFilter = authorFilter.trim().toLowerCase();
    result = result.filter((book) =>
      book.author.toLowerCase().includes(normalizedFilter),
    );
  }

  if (availableFilter !== null) {
    const wantsAvailable = availableFilter === "true";
    result = result.filter((book) => book.available === wantsAvailable);
  }

  sendJson(response, 200, { data: result, total: result.length });
}

function handleGetBookById(response: ServerResponse, rawId: string): void {
  const id = parseBookId(rawId);
  if (id === null) {
    sendValidationError(
      response,
      "El identificador debe ser un número entero positivo",
    );
    return;
  }

  const book = books.find((item) => item.id === id);
  if (!book) {
    sendBookNotFound(response);
    return;
  }

  sendJson(response, 200, { data: book });
}

async function handleCreateBook(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const body = await readJsonBody(request);
  const result = validateCreateInput(body);

  if (!result.valid || !result.value) {
    sendValidationError(response, result.message ?? "Datos inválidos");
    return;
  }

  const newBook: Book = {
    id: nextId,
    title: result.value.title,
    author: result.value.author,
    publicationYear: result.value.publicationYear,
    available: result.value.available,
  };
  nextId += 1;

  books.push(newBook);

  sendJson(response, 201, { data: newBook });
}

async function handleUpdateBook(
  request: IncomingMessage,
  response: ServerResponse,
  rawId: string,
): Promise<void> {
  const id = parseBookId(rawId);
  if (id === null) {
    sendValidationError(
      response,
      "El identificador debe ser un número entero positivo",
    );
    return;
  }

  const book = books.find((item) => item.id === id);
  if (!book) {
    sendBookNotFound(response);
    return;
  }

  const body = await readJsonBody(request);
  const result = validateUpdateInput(body);

  if (!result.valid || !result.value) {
    sendValidationError(response, result.message ?? "Datos inválidos");
    return;
  }

  const update = result.value;
  if (update.title !== undefined) book.title = update.title;
  if (update.author !== undefined) book.author = update.author;
  if (update.publicationYear !== undefined) book.publicationYear = update.publicationYear;
  if (update.available !== undefined) book.available = update.available;

  sendJson(response, 200, { data: book });
}

function handleDeleteBook(response: ServerResponse, rawId: string): void {
  const id = parseBookId(rawId);
  if (id === null) {
    sendValidationError(
      response,
      "El identificador debe ser un número entero positivo",
    );
    return;
  }

  const index = books.findIndex((item) => item.id === id);
  if (index === -1) {
    sendBookNotFound(response);
    return;
  }

  books.splice(index, 1);
  sendNoContent(response);
}

function handleRouteNotFound(
  response: ServerResponse,
  method: string,
  pathname: string,
): void {
  sendJson(response, 404, {
    error: "ROUTE_NOT_FOUND",
    message: "La ruta solicitada no existe",
    method,
    path: pathname,
  });
}

const server = createServer(async (request, response) => {
  try {
    const method = request.method ?? "GET";
    const requestUrl = new URL(
      request.url ?? "/",
      `http://${request.headers.host ?? "localhost"}`,
    );
    const { pathname, searchParams } = requestUrl;

    const segments = pathname.split("/").filter((segment) => segment.length > 0);

    if (method === "GET" && segments.length === 2 && segments[0] === "api" && segments[1] === "health") {
      handleHealth(response);
      return;
    }

    if (segments[0] === "api" && segments[1] === "books") {
      if (segments.length === 2) {
        if (method === "GET") {
          handleListBooks(response, searchParams);
          return;
        }
        if (method === "POST") {
          await handleCreateBook(request, response);
          return;
        }
      }

      if (segments.length === 3) {
        const rawId = segments[2] as string;

        if (method === "GET") {
          handleGetBookById(response, rawId);
          return;
        }
        if (method === "PATCH") {
          await handleUpdateBook(request, response, rawId);
          return;
        }
        if (method === "DELETE") {
          handleDeleteBook(response, rawId);
          return;
        }
      }
    }

    handleRouteNotFound(response, method, pathname);
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      sendJson(response, 400, {
        error: "INVALID_JSON",
        message: "El body contiene un JSON inválido",
      });
      return;
    }
    console.error("Error inesperado:", error);
    sendJson(response, 500, {
      error: "INTERNAL_SERVER_ERROR",
      message: "Ocurrió un error interno",
    });
  }
});

server.listen(PORT, () => {
  console.log(`Servidor disponible en http://localhost:${PORT}`);
});
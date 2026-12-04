import { getDatabase } from "@netlify/database";

// Um único cliente por instância da função (não por requisição).
export const db = getDatabase();

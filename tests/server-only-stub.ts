// Stub de `server-only` para os testes. Em produção o pacote real impede
// que módulos de servidor entrem no bundle do cliente; sob o Vitest (que não
// é o runtime do Next) ele lançaria, então o aliasamos para um no-op.
export {};

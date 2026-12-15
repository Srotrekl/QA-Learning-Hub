import { z } from "zod";

// Zod 4 normally compiles parsers with `new Function(...)` ("JIT"). A strict Content-Security-Policy
// without 'unsafe-eval' reports (and, once enforced, would block) that call. Parsing here is small
// and not performance critical, so JIT is switched off. Import this module for its side effect
// from every module that defines Zod schemas.
z.config({ jitless: true });

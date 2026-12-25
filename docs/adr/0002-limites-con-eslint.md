# 0002. Los límites entre módulos se aplican con ESLint

**Fecha:** 2026-12-22 · **Estado:** aceptada

**Contexto.** El plan prohíbe, por ejemplo, que `roast` lea el historial o que `core` use la red. Sin una comprobación automática, esas reglas se erosionan.

**Decisión.** `ALLOWED_IMPORTS`, en `eslint.config.js`, lista lo que cada módulo puede importar; lo demás está prohibido. Se usan reglas integradas de ESLint, sin un monorepo ni otro plugin.

**Consecuencias.** Un módulo nuevo debe añadirse a la lista o quedará sin vigilar. Los límites dependen de rutas relativas: introducir alias de importación exigiría adaptar las reglas.

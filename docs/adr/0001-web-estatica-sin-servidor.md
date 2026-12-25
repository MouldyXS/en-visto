# 0001. El MVP es una web estática sin servidor

**Fecha:** 2026-12-22 · **Estado:** aceptada

**Contexto.** El historial de YouTube es sensible y el MVP genera el roast con plantillas, sin IA.

**Decisión.** Todo se procesa en el navegador. El servicio Node local llega en la fase 7, solo para custodiar claves y llamar a modelos.

**Consecuencias.** Ningún dato importado necesita salir del equipo y no hay servidor que mantener. A cambio, el historial se pierde al cerrar la pestaña y hay que reimportarlo.

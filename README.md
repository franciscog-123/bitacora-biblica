# Bitácora Bíblica (v0.1)

Aplicación Android **100 % offline**, gratuita y de código abierto para llevar el registro de lectura bíblica, estudiar con contexto real y mantener el hábito diario sin distracciones ni rastreadores.

## Módulos incluidos

1. **Plan de lectura:** Pantalla principal con asistente inicial (3 estados: *Pendiente*, *Leído previamente* y *Estudiado en la app*), 4 planes de lectura (Secuencial, AT+NT paralelo, Cronológico y Sabiduría/Evangelios), sistema de *Vueltas* al terminar los 1,189 capítulos, promedio diario y resumen anual desde la fecha de instalación, mini calendario mensual e historial de jornadas.
2. **Biblia offline:** Incluye la **Reina-Valera 1909** (dominio público) empaquetada durante la compilación y un **importador local de archivos `.json`** (para cargar tu propia traducción, como Reina-Valera 1960, guardada en IndexedDB en tu teléfono). Resaltado en 5 colores, favoritos, referencias cruzadas y **candado automático anti-trampa** durante las sesiones de práctica.
3. **Práctica y memoria:** 6 dinámicas ordenadas pedagógicamente (*Grupos literarios*, *Orden bíblico*, *¿Antes o después?*, *¿Qué libro va en el medio?*, *Siglas bíblicas* y *Busca el versículo en tu Biblia física*) con estadísticas de precisión global.
4. **Contexto y estudio:** Fichas completas y reales para los **66 libros** (autor, época, estructura, propósito, contexto histórico y lingüístico) más análisis por capítulo sincronizado con tu avance.
5. **Linajes bíblicos:** Árbol genealógico desplegable (ramas de Caín y Set), buscador rápido de personajes y fichas biográficas detalladas desbloqueables según tu lectura.
6. **Geografía bíblica:** Mapa interactivo SVG con zoom, *Modo Enseñanza* y 8 etapas históricas desbloqueables (incluyendo Jueces, Reino Unido de David y Salomón, Exilio/Retorno y los 3 viajes de Pablo por separado + viaje a Roma).
7. **Cuaderno de estudio:** Apuntes, bosquejos y reflexiones filtrables por libro/categoría, con exportación legible en `.txt` y `.md`.

## Garantías de privacidad y seguridad

* **Sin acceso a Internet:** El script `scripts/configure-android.py` elimina explícitamente `android.permission.INTERNET` y `android.permission.ACCESS_NETWORK_STATE` con `tools:node="remove"` en el `AndroidManifest.xml` final.
* **Permisos mínimos locales:** Solo utiliza permisos para notificaciones y alarmas offline (`POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `VIBRATE`).
* **Sin servidores ni telemetría:** Todos los datos viven únicamente en el teléfono. Compartir el progreso es 100 % voluntario mediante el menú nativo de Android.
* **Integridad verificable:** Cada compilación genera un archivo `.sha256` junto al `.apk`.

## Recordatorios inteligentes

* Hora configurable por el usuario.
* Hasta 3 avisos espaciados cada 30 minutos si no se responde ni se pospone.
* Último recordatorio a las 9:00 p. m. (silencio después).
* Si se deja pasar el día anterior sin registrar actividad, al abrir la app pregunta amablemente si leíste y olvidaste marcarlo o si fue día de pausa.

## Compilación automática en GitHub Actions

Configura estos 4 secretos en **Settings → Secrets and variables → Actions**:
* `KEYSTORE_BASE64`
* `KEYSTORE_PASSWORD`
* `KEY_ALIAS`
* `KEY_PASSWORD`

El archivo `Bitacora-Biblica-v0.1.apk` se descarga desde la pestaña **Actions** (o desde **Releases** al crear un tag `v0.1.0`).

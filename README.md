# HÉROE DEL HIERRO · Web adaptable + Supabase

Prototipo demostrativo del Semáforo de Energía y el Carné del Héroe, con interfaz responsive para celular, tablet y computadora.

## Qué incluye

- Diseño adaptable: menú lateral en escritorio, navegación compacta en tablet y barra inferior en celular.
- Panel general con indicadores y últimas evaluaciones.
- Directorio de estudiantes con búsqueda y filtro por nivel.
- Formulario de evaluación con vista previa instantánea del semáforo.
- Prioridad automática de señales rojas sobre amarillas.
- Recetario con búsqueda, filtros por categoría y detalle de ingredientes/preparación.
- Recomendaciones educativas para verde y amarillo. En rojo se prioriza la derivación sanitaria.
- Modo demostración local con datos ficticios.
- Conexión opcional a Supabase Auth, PostgreSQL con RLS y Supabase Realtime.

## Probar el modo demostración

1. Abre la carpeta en Visual Studio Code.
2. Usa Live Server para abrir `index.html` (o ejecuta un servidor estático local).
3. Si `config.js` todavía contiene los textos `PEGA_AQUI`, aparecerá el botón **Entrar al modo demostración**.
4. Prueba el directorio, búsqueda, filtros, nueva evaluación, vista previa instantánea y recetario.

Los datos de demostración se guardan en `localStorage` del navegador y no se sincronizan entre dispositivos.

## Configurar Supabase

1. Crea un proyecto en Supabase.
2. En **SQL Editor → New query**, ejecuta todo el contenido de `supabase/schema.sql`.
3. Copia el **Project URL** y la **Publishable key** (o la clave `anon` heredada).
4. Pega los valores en `config.js`:

```js
window.APP_CONFIG = {
  SUPABASE_URL: 'https://TU-PROYECTO.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_TU_CLAVE'
};
```

5. En Supabase, habilita Email en **Authentication → Sign In / Providers**.
6. En **Authentication → URL Configuration**, establece la URL publicada en Vercel como Site URL y añádela a Redirect URLs.
7. Abre la web, crea una cuenta y luego inicia sesión.

**Seguridad:** nunca coloques una `service_role` ni una `sb_secret` en el frontend, GitHub o Vercel. La clave publicable puede estar en el navegador; RLS es lo que restringe el acceso a las filas. El esquema de este prototipo permite que cada cuenta vea sus propios registros; no es todavía un sistema institucional multirol compartido.

## Publicar con GitHub + Vercel

1. Sube el contenido de esta carpeta a la raíz del repositorio GitHub (no subas el ZIP como único archivo).
2. En Vercel, importa el repositorio `heroe-del-hierro-web`.
3. Para este proyecto estático, selecciona **Other** como Framework Preset. No se necesita Build Command ni Install Command. Deja la raíz del proyecto como `./` y usa el directorio raíz como salida si Vercel solicita un Output Directory.
4. Pulsa **Deploy**.
5. Cada vez que hagas commit/push a la rama conectada, Vercel generará un nuevo deployment.
6. Copia la URL `https://...vercel.app` y configúrala en Supabase → Authentication → URL Configuration.

Si el proyecto ya está importado en Vercel, reemplaza/sube los archivos actualizados a la rama conectada de GitHub. Vercel volverá a desplegar automáticamente.

## Reglas del Semáforo de Energía

- **Rojo:** palidez marcada, mareos, dolor de cabeza frecuente o desgano persistente.
- **Amarillo:** si no hay señal roja y se marca cansancio rápido, sueño frecuente, dificultad de concentración o rechazo de alimentos con hierro.
- **Verde:** si no se marca ninguna de las señales anteriores.

La regla de prioridad roja prevalece sobre amarilla. Es una reproducción simplificada del prototipo escolar y debe validarse con profesionales de salud antes de cualquier uso real.

## Uso responsable

- Para la exposición utiliza exclusivamente datos ficticios. No ingreses nombres, teléfonos, resultados clínicos ni otra información real de menores.
- Las recetas son contenido educativo general, no tratamiento ni garantía de prevención de anemia. Revisar alergias, tolerancia, porciones y adecuación por edad con la familia o un profesional de nutrición.
- Ante señales rojas, contactar al apoderado el mismo día y priorizar evaluación por personal de salud. No retrasar la atención por probar recetas.
- Antes de un piloto real se requiere validación clínica/nutricional, revisión de privacidad, consentimiento informado y autorización institucional.

## Estructura

```text
heroe-del-hierro-web/
├── index.html
├── styles.css
├── app.js
├── config.js
├── README.md
└── supabase/
    └── schema.sql
```

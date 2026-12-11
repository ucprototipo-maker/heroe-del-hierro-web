# HÉROE DEL HIERRO · Web + Supabase

Prototipo demostrativo para convertir el **Semáforo de Energía** y el **Carné del Héroe** en una aplicación web adaptable a celular y computadora.

## 1. Qué incluye esta versión

- Panel con total de estudiantes y conteo por último nivel evaluado.
- Registro de estudiantes de 5 a 10 años.
- Formulario de observación escolar basado en el prototipo imprimible.
- Clasificación automática con prioridad de señales rojas.
- Recomendaciones de recetas para niveles verde y amarillo.
- En nivel rojo, prioriza la derivación y no presenta recetas como sustituto de atención.
- Inicio de sesión y creación de cuenta con Supabase Auth.
- PostgreSQL y políticas Row Level Security (RLS).
- Actualización del panel con Supabase Realtime.
- Modo demostración local con datos ficticios, sin necesidad de configurar Supabase.

## 2. Probar inmediatamente (sin Supabase)

1. Descarga y descomprime el ZIP.
2. Abre la carpeta en Visual Studio Code.
3. Instala la extensión **Live Server**.
4. Haz clic derecho en `index.html` y elige **Open with Live Server**.
5. En la pantalla inicial, pulsa **Entrar al modo demostración**.
6. Prueba las opciones Resumen, Estudiantes, Nueva evaluación y Recetario.

El modo demostración guarda la información ficticia en el almacenamiento local del navegador. No sincroniza con otros dispositivos.

## 3. Configurar Supabase

### A. Crear el proyecto

1. Entra a https://supabase.com/dashboard.
2. Crea un proyecto y espera a que termine de inicializarse.
3. Abre **SQL Editor** → **New query**.
4. Abre el archivo `supabase/schema.sql` de esta carpeta, copia todo su contenido y pégalo en el editor SQL.
5. Pulsa **Run**. Deben crearse `profiles`, `students` y `evaluations`, sus políticas RLS y la suscripción Realtime.

### B. Copiar las credenciales públicas

1. En Supabase abre **Connect** o **Project Settings → API Keys**.
2. Copia el **Project URL**.
3. Copia la **Publishable key** (empieza con `sb_publishable_`). En proyectos antiguos también puede aparecer la clave `anon` heredada.
4. Abre `config.js` y reemplaza los dos valores de ejemplo:

```js
window.APP_CONFIG = {
  SUPABASE_URL: 'https://TU-PROYECTO.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_TU_CLAVE'
};
```

La publishable key está diseñada para estar en el navegador. **Nunca uses `sb_secret_...` ni `service_role` en `config.js`, GitHub o cualquier archivo frontend.** La seguridad de los datos depende de RLS y de las políticas SQL incluidas.

### C. Habilitar y preparar el acceso

1. En Supabase entra a **Authentication → Sign In / Providers** y verifica que Email esté habilitado.
2. Para la primera cuenta, puedes usar el botón **Crear cuenta** de la web y confirmar el correo si Supabase lo solicita.
3. También puedes crear/invitar un usuario desde **Authentication → Users**.
4. Luego inicia sesión con ese correo y contraseña en la aplicación.

Cada cuenta solo consulta y modifica los estudiantes y evaluaciones que ella misma creó, según las políticas de este prototipo. Las cuentas docentes no comparten automáticamente sus registros.

### D. URLs de autenticación

Cuando ya tengas la URL publicada en GitHub Pages:

1. En Supabase abre **Authentication → URL Configuration**.
2. Configura **Site URL** con la URL exacta de GitHub Pages, por ejemplo `https://TU-USUARIO.github.io/heroe-del-hierro-web/`.
3. Añade esa misma dirección a **Redirect URLs**.
4. Para pruebas locales, puedes añadir `http://127.0.0.1:5500/**`.

Si utilizas otro puerto con Live Server, añade la URL local que aparece en la barra del navegador.

## 4. Publicar en GitHub Pages

1. En GitHub crea un repositorio, por ejemplo `heroe-del-hierro-web`.
2. Sube **el contenido de esta carpeta**, no la carpeta contenedora duplicada. `index.html` debe quedar en la raíz del repositorio.
3. Confirma que estén en la raíz `index.html`, `app.js`, `styles.css` y `config.js`; y que exista la carpeta `supabase/` con `schema.sql`.
4. En el repositorio entra a **Settings → Pages**.
5. En **Build and deployment**, selecciona **Deploy from a branch**.
6. Elige la rama `main` y la carpeta `/(root)`. Pulsa **Save**.
7. Espera la publicación y abre la dirección que GitHub Pages muestra en esa pantalla.
8. Regresa a Supabase y registra esa dirección en **Authentication → URL Configuration** (paso 3.D).

Cada cambio que subas a la rama `main` se volverá a publicar.

## 5. Reglas de clasificación implementadas

- **Rojo:** palidez marcada, mareos, dolor de cabeza frecuente o desgano persistente.
- **Amarillo:** si no hay una señal roja y se marca cansancio rápido, sueño frecuente, dificultad de concentración o rechazo de alimentos con hierro.
- **Verde:** si no se marca ninguna de las señales anteriores.

La prioridad roja prevalece sobre las demás señales. Esta automatización reproduce de forma simplificada el semáforo del prototipo y debe validarse con profesionales de salud antes de cualquier uso real.

## 6. Qué mostrar en la exposición

1. Inicia sesión con una cuenta de demostración o entra al modo local.
2. Muestra el dashboard con los datos ficticios.
3. Registra un estudiante ficticio.
4. Abre Nueva evaluación y marca cansancio/sueño: el sistema debe mostrar amarillo y sugerir recetas educativas.
5. Haz otra evaluación y marca palidez marcada: debe prevalecer rojo y mostrar la ruta de derivación, sin sugerir recetas como tratamiento.
6. Vuelve al dashboard y muestra el conteo actualizado.
7. Si usas dos navegadores/dispositivos con la misma cuenta Supabase, registra un cambio en uno y muestra la actualización del otro (Realtime).

## 7. Límites y seguridad

- **No ingreses nombres, teléfonos, diagnósticos, hemoglobina ni otra información real de menores para la exposición.** Utiliza datos ficticios.
- GitHub Pages publica el frontend en Internet. El archivo `config.js` y la publishable key son visibles; eso es normal para una app web. La clave secreta nunca debe estar allí.
- RLS limita cada cuenta a sus propios registros, pero esto todavía no es un sistema institucional multirol completo.
- Este prototipo no incluye portal para padres, WhatsApp, registro de hemoglobina, prescripción, tratamiento ni control clínico.
- Las recetas son contenido educativo general, no tratamiento ni prevención garantizada de anemia. Confirmar alergias, tolerancia, porciones y adecuación por edad con la familia o un profesional de nutrición.
- El semáforo es una guía de observación escolar, no un diagnóstico. Ante señales rojas, contactar al apoderado el mismo día y priorizar evaluación por personal de salud. No retrasar la atención por probar recetas.
- Antes de un piloto real se requiere revisión de privacidad, consentimiento informado, seguridad institucional y validación clínica/nutricional.

## Estructura de archivos

```text
heroe-del-hierro-web/
├── index.html
├── app.js
├── styles.css
├── config.js
├── README.md
└── supabase/
    └── schema.sql
```

# HÉROE DEL HIERRO · Aplicación web conectada a Supabase

Esta versión **no incluye modo demostración ni datos ficticios**. El acceso requiere una conexión real con Supabase. Los estudiantes y las evaluaciones se guardan en PostgreSQL y el panel recibe cambios mediante Supabase Realtime.

## Funcionalidades

- Inicio de sesión real con Supabase Auth.
- Sin registro público: las cuentas las crea el administrador desde el módulo Usuarios.
- Gestión administrativa de usuarios: crear cuenta, asignar rol, activar/desactivar y restablecer contraseña.
- Contraseña temporal generada en el servidor mediante una Supabase Edge Function; el usuario debe cambiarla al primer ingreso.
- Registro de estudiantes y evaluaciones en Supabase.
- Historial individual por estudiante: muestra todas las señales marcadas y no marcadas, observaciones, indicaciones guardadas y recetas recomendadas en cada evaluación.
- Eliminación de estudiantes: quien registró al estudiante puede eliminarlo; el administrador puede eliminar cualquier ficha. La eliminación también borra el historial asociado.
- Semáforo calculado automáticamente; las señales rojas tienen prioridad.
- Recetario educativo con búsqueda y filtros.
- Dashboard y actualizaciones en tiempo real.
- Interfaz responsive para computadora, tablet y celular.

## 1. Configurar la base de datos

En Supabase → SQL Editor, ejecuta los archivos en este orden:

1. `supabase/schema.sql`
2. `supabase/schema-users.sql`
3. `supabase/update-student-history.sql`

El segundo archivo amplía perfiles y roles, y actualiza las políticas de seguridad. El tercer archivo agrega los campos de indicaciones y recetas al historial y habilita la eliminación segura de estudiantes. Ejecuta la actualización nueva una sola vez; no borres las tablas ni los registros existentes.

## 2. Crear el primer administrador

La primera cuenta administradora debe crearse desde Supabase porque todavía no existe un administrador que pueda usar el módulo de gestión:

1. Supabase → Authentication → Users → Add user → Create new user.
2. Escribe tu correo y una contraseña inicial segura. Confirma/crea la cuenta desde el panel.
3. Abre `supabase/setup-first-admin.sql`, reemplaza `TU_CORREO_ADMIN@EJEMPLO.COM` por tu correo exacto y ejecuta el SQL en Supabase → SQL Editor.
4. Comprueba que la consulta de verificación muestre `role = admin` e `is_active = true`.

Después podrás iniciar sesión en la web y abrir **Usuarios** para crear las demás cuentas. No necesitas usar el botón de registro público ni depender del envío de correos de confirmación para cada usuario.


## Historial y eliminación de estudiantes

En **Estudiantes**, cada fila incluye el botón **Ver historial**. Allí se muestran, de la evaluación más reciente a la más antigua, la fecha, el nivel del semáforo, las ocho señales (marcadas y no marcadas), las observaciones, las indicaciones y las recetas recomendadas con sus fotografías. Las nuevas evaluaciones guardan una copia de las recetas sugeridas para que el historial no dependa de cambios futuros en el recetario.

El botón **Eliminar** aparece para quien registró al estudiante y para el administrador. Antes de confirmar, la web advierte que la eliminación es permanente y también elimina las evaluaciones asociadas. Para que el administrador pueda eliminar fichas registradas por otros usuarios, es obligatorio ejecutar `supabase/update-student-history.sql` en el SQL Editor de Supabase.

## 3. Configurar las credenciales públicas de la web

Abre `config.js` y reemplaza los dos valores de ejemplo:

```js
window.APP_CONFIG = {
  SUPABASE_URL: 'https://TU-PROJECT-REF.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_TU_CLAVE_PUBLICA'
};
```

Obtén ambos valores desde Supabase → Project Settings → API Keys (o Connect, según la interfaz del panel).

- En el navegador solo va la URL del proyecto y la **Publishable key** (o la `anon` heredada).
- **Nunca** pongas una Secret key ni `service_role` en `config.js`, GitHub, HTML o JavaScript del navegador.
- Como `config.js` es un archivo estático, no basta con crear variables de entorno en Vercel: debes poner la URL y la clave publicable en este archivo y subirlo al repositorio.

## 4. Configurar Supabase Auth

En Supabase → Authentication → URL Configuration:

- Site URL: la URL final de Vercel, por ejemplo `https://heroe-del-hierro-web.vercel.app`.
- Redirect URLs: añade también esa URL.

La web no ofrece auto-registro público. Si una persona necesita acceso, el administrador la crea desde el módulo **Usuarios**.

## 5. Desplegar la Edge Function de administración

La creación de cuentas, asignación de roles, activación/desactivación y restablecimiento de contraseñas se ejecutan en el servidor, nunca con una clave privilegiada en el navegador.

En Supabase → Edge Functions → Deploy a new function → Via Editor:

1. Crea una función llamada exactamente `admin-users`.
2. Copia el contenido de `supabase/functions/admin-users/index.ts` en el editor.
3. Despliega la función.
4. Mantén la verificación JWT habilitada. El archivo `supabase/config.toml` declara `verify_jwt = true` para esa función.

La función lee los secretos internos estándar del entorno de Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`) y también admite los mapas de claves actuales `SUPABASE_PUBLISHABLE_KEYS` y `SUPABASE_SECRET_KEYS`. Si el proyecto no expone alguna variable, configúrala en Edge Functions → Secrets. La clave secreta solo debe existir en el servidor.

Documentación oficial: [desplegar desde el Dashboard](https://supabase.com/docs/guides/functions/quickstart-dashboard) y [variables de entorno de Edge Functions](https://supabase.com/docs/guides/functions/secrets).

## 6. Publicar con GitHub + Vercel

1. Sube el contenido de esta carpeta a la raíz del repositorio GitHub; no subas el ZIP como único archivo.
2. Vercel → proyecto → Deployments. Si ya importaste el repositorio, cada commit en la rama conectada genera un nuevo despliegue.
3. Verifica que `index.html`, `app.js`, `styles.css` y `config.js` estén en la raíz del repositorio.
4. Abre la URL de Vercel y prueba el inicio de sesión con la cuenta administradora.

## 7. Crear y administrar usuarios

Después de iniciar sesión como administrador:

1. Abre **Usuarios** en el menú lateral.
2. Selecciona **Crear usuario**.
3. Ingresa nombre, correo y rol.
4. El sistema crea la cuenta en Supabase Auth con correo confirmado y genera una contraseña temporal aleatoria.
5. Copia la contraseña temporal y entrégala al usuario por un canal privado.
6. En el primer inicio de sesión, la aplicación obliga a cambiarla.

El administrador también puede cambiar roles, desactivar/activar cuentas y generar una nueva contraseña temporal. La lista y las operaciones se validan en la Edge Function contra el rol `admin`.

## Alcance actual de permisos y datos

- Los roles habilitados son `admin`, `docente` y `salud`.
- Docentes consultan y gestionan los registros que crean. Administradores y personal de salud pueden consultar los registros del proyecto; las altas y modificaciones quedan asociadas al usuario que las realiza.
- El acceso de padres/apoderados no se habilita todavía: antes se debe implementar una relación verificada entre cada cuenta familiar y sus hijos, con políticas RLS específicas.
- Antes de usar con menores reales, completa revisión de privacidad, autorización institucional y consentimiento de los apoderados. La plataforma es una herramienta de observación, no diagnostica anemia.

## Reglas del Semáforo

- **Rojo:** palidez marcada, mareos, dolor de cabeza frecuente o desgano persistente.
- **Amarillo:** si no hay señal roja y se marca cansancio rápido, sueño frecuente, dificultad de concentración o rechazo de alimentos con hierro.
- **Verde:** si no se marca ninguna de las señales anteriores.

Ante señales rojas se prioriza contactar al apoderado y la evaluación sanitaria; no se debe retrasar la atención por probar recetas. Las recetas son contenido educativo, no tratamiento.

## Estructura

```text
heroe-del-hierro-web/
├── index.html
├── styles.css
├── app.js
├── config.js
├── README.md
└── supabase/
    ├── schema.sql
    ├── schema-users.sql
    ├── setup-first-admin.sql
    ├── config.toml
    └── functions/
        └── admin-users/
            └── index.ts
```


## Fotografías del recetario

Las fotografías del recetario se almacenan en `assets/recipes/`. Cada imagen está asociada directamente a su receta en `app.js` y se muestra en las tarjetas del recetario, en el detalle de cada receta y en las recomendaciones de evaluación. Para agregar o reemplazar una fotografía, actualiza el archivo correspondiente y conserva la ruta indicada en el objeto de la receta.

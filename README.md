# Energía en la Escuela · versión adaptada

Aplicación web responsive para registrar, visualizar y analizar relevamientos de consumo energético dentro de una institución educativa.

## Qué resuelve

La app quedó reconvertida desde una base turística a un caso escolar concreto. Ahora permite:

- cargar relevamientos energéticos por espacio de la escuela
- registrar ubicación, hora, turno, iluminación, equipos eléctricos, ocupación y luz natural
- visualizar registros en tabla filtrable
- eliminar registros cargados
- ver indicadores básicos de eficiencia
- exportar datos a CSV y JSON
- imprimir la vista activa o descargarla en PDF
- gestionar acceso con Supabase

## Estructura funcional

### Pantalla de inicio
- accesos rápidos a carga, registros y resultados
- resumen ejecutivo con KPIs y gráficos

### Formulario de carga
- ubicación: Aula, Pasillo, Oficina, Biblioteca u Otro
- ubicación libre cuando se elige Otro
- hora, fecha y turno
- cantidad total de luces
- cantidad de luces encendidas
- equipos eléctricos en uso
- presencia o ausencia de personas
- luz natural suficiente o insuficiente
- observaciones y posibles mejoras

### Datos registrados
- tabla con todos los campos relevantes
- filtros por fecha, ubicación, turno y ocupación
- eliminación de registros desde la grilla

### Resultados
- porcentaje de luces encendidas sobre el total
- cantidad de espacios sin uso con luces encendidas
- cantidad de equipos eléctricos en uso
- gráficos por ubicación, turno, ocupación y luz natural
- hallazgos automáticos y resumen ejecutivo

## Archivos

- `index.html`
- `styles.css`
- `app.js`
- `supabase.js`
- `schema.sql`
- `netlify.toml`

## Requisitos técnicos

- frontend estático, listo para GitHub Pages o Netlify
- backend y autenticación con Supabase
- diseño responsive y mobile-first
- impresión y exportación básicas sin build step

## Cómo probar local

```bash
python -m http.server 8080
```

Luego abrir:

```bash
http://localhost:8080
```

## Configuración de Supabase

En `supabase.js` definí:

```js
window.SUPABASE_URL = "https://TU-PROYECTO.supabase.co";
window.SUPABASE_ANON_KEY = "TU-KEY-PUBLICA";
```

## Base de datos

Ejecutá `schema.sql` completo en Supabase.

Ese script crea:

- `schools`
- `profiles`
- `energy_surveys`
- trigger de alta automática para la primera cuenta
- políticas RLS por institución

## Deploy

### GitHub Pages
1. Crear repo nuevo.
2. Subir estos archivos al root.
3. Ir a `Settings > Pages`.
4. Elegir `Deploy from a branch`.
5. Seleccionar `main` y `/root`.

### Netlify
No requiere build. `netlify.toml` ya está preparado.

## Observación importante

La app actual ya no depende del esquema turístico anterior. Si querés desplegar esta versión sobre el mismo proyecto Supabase viejo, ejecutá el nuevo `schema.sql` y verificá que el frontend apunte a esas tablas nuevas. Mezclar ambos modelos en paralelo es posible, pero conceptualmente es deuda técnica gratuita. Mejor no comprarla.

# GeoZone

GeoZone es un editor de mapas público y abierto para crear, editar y dividir
zonas de trabajo en cualquier parte del mundo, con importación y exportación
GeoJSON. Está diseñado para ejecutarse por completo en el navegador.

El primer hito incluye el mapa mundial, cuatro mapas base gratuitos de
OpenFreeMap y la interfaz en inglés, español y portugués. Las herramientas de
edición de polígonos y proyectos se desarrollarán en los siguientes hitos.

## Ejecutar en local

Requisitos: Node.js 24 LTS y pnpm 11.

```sh
pnpm install
pnpm dev
```

Abre la URL local que muestra Vite. Comprueba la compilación de producción con:

```sh
pnpm lint
pnpm build
pnpm preview
```

## Desplegar en GitHub Pages

Al hacer push a la rama `main` se ejecuta `.github/workflows/deploy.yml`. En la
configuración del repositorio, selecciona **GitHub Actions** como origen de
compilación y despliegue de Pages. El flujo configura automáticamente la
subruta del repositorio; el nombre del repositorio no está fijado en Vite.

Para probar localmente una compilación con subruta:

```powershell
$env:VITE_BASE = '/nombre-del-repositorio/'
pnpm build
```

## Mapas base

La lista de mapas base y sus URL de estilos están en
`src/config/basemaps.ts`. Edita ese archivo para cambiar o reemplazar el
proveedor; los nombres visibles se toman de los diccionarios tipados de
`src/i18n/`.

## Privacidad y datos de proyectos

GeoZone no tiene backend, cuentas, analítica ni claves de API. Los datos de los
proyectos están diseñados para permanecer en IndexedDB en el navegador del
usuario y no se suben a ningún servidor. Este primer hito, centrado en el mapa,
aún no guarda proyectos; el almacenamiento local y las copias de seguridad se
añadirán en hitos posteriores.

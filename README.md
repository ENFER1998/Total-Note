# Total Note v2.0

Aplicación web de gestión financiera personal, inventario, taller y cuentas por cobrar/pagar conectada a **Google Sheets** mediante **Google Apps Script**.

## Novedades de esta versión (v2.0)

- **Nuevo módulo "Por Cobrar":** Pensado para gastos adelantados, préstamos o compras compartidas (ej. celular) que se cobran en otro mes.
  - Barra de progreso para **cobros totales o parciales**.
  - Opción **"Descontar de Caja ahora"** al crear el registro.
  - Al confirmar un cobro, se registra automáticamente el **ingreso en `Caja_General`** en el mes actual.
  - Alertas automáticas cuando la fecha estimada está próxima o vencida.
  - La pestaña `Por_Cobrar` se crea **automáticamente** en Google Sheets al actualizar el script.
- **Rediseño visual completo:**
  - Interfaz moderna responsive: **barra inferior flotante** en móvil y **sidebar fija** en escritorio.
  - **Modo claro / oscuro** guardado automáticamente.
  - Tarjeta de balance con **selector de mes**, **ojo de privacidad** para ocultar montos y **acciones rápidas**.
  - **Gráfico circular (SVG Donut)** de gastos del mes con desglose expandible por categoría y concepto.
  - Buscadores en tiempo real y filtros en *Por Cobrar*, *Inventario*, *Taller* y *Caja*.
- **Correcciones incluidas:**
  - Se corrigió el envío de `cuotasTotales` y `diaVenc` al registrar nuevas obligaciones.
  - El total de venta se recalcula automáticamente al cambiar la cantidad.
  - Formato de moneda guaraníes (`PYG`) sin decimales innecesarios.

## Cómo actualizar tu sistema

### 1. Actualizar Google Apps Script (`codigo.gs`)
1. Abrí tu planilla de Google Sheets → **Extensiones → Apps Script**.
2. Reemplazá todo el contenido del archivo de script con el nuevo `codigo.gs`.
3. Guardá (**Ctrl + S**) y hacé clic en **Implementar → Gestionar implementaciones → Editar (lápiz) → Versión: Nueva versión → Implementar**.
   *(Así mantenés la misma URL de Web App sin tener que cambiarla en `app.js`.)*

### 2. Actualizar GitHub
1. Subí los archivos `index.html`, `style.css`, `app.js`, `codigo.gs` y `README.md` a la rama `main` de tu repositorio `ENFER1998/Total-Note` (reemplazando los anteriores).
2. Esperá unos segundos a que GitHub Pages actualice y recargá la página con limpieza de caché (`Ctrl + F5`).

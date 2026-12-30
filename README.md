# Total Note v2.1

Aplicación web de gestión financiera personal, inventario, taller y cuentas por cobrar/pagar conectada a **Google Sheets** mediante **Google Apps Script**.

## Novedades de v2.1 (incluye todo v2.0)

- **Miniaturas en Inventario & Ventas:**
  - Podés cargar o sacar una foto al **agregar** o **editar** cualquier artículo.
  - Se comprime automáticamente en el navegador (máx. 260×260 px JPEG) para guardarse liviana en la **columna H (`Miniatura`)** de la hoja `Inventario` (sin permisos extra de Drive).
  - La foto se muestra al lado del nombre del artículo, se puede tocar para **verla en grande**, y también aparece como **vista previa con stock disponible** al registrar una venta.
- **Control y detalle de gastos más claro:**
  - En el **Dashboard**, el panel de gastos muestra cantidad de movimientos, total en **Efectivo** vs. **Transferencia**, gráfico circular por categoría y, al desplegar cada categoría, **cada movimiento individual** con fecha, método de pago y monto.
  - En **Movimientos de Caja**, se suma la fila de **Efectivo neto** y **Transferencia neta** para cuadrar caja física y banco al instante.
  - Al agregar stock con **"Restar costo de la Caja"**, ahora elegís si pagaste en **Efectivo** o **Transferencia**.
- **Módulo Por Cobrar (de Yanina):** gastos adelantados, préstamos o compras compartidas entre meses, con cobros totales/parciales, descuento opcional de caja al crear, ingreso automático en `Caja_General` al cobrar y alertas de vencimiento.
- **Diseño moderno v2.1:** modo claro/oscuro, barra inferior móvil + sidebar fija en escritorio, selector de mes, ojo de privacidad, acciones rápidas y buscadores/filtros en todas las vistas.

## Cómo actualizar tu sistema

### 1. Google Apps Script (`codigo.gs`)
1. Abrí tu planilla de Google Sheets → **Extensiones → Apps Script**.
2. Reemplazá todo el contenido del script por el nuevo `codigo.gs`.
3. Guardá (**Ctrl + S**) → **Implementar → Gestionar implementaciones → Editar (lápiz) → Versión: Nueva versión → Implementar** (conservás la misma URL de Web App).
   - La pestaña `Por_Cobrar` y el encabezado `Miniatura` en la columna H de `Inventario` se crean automáticamente.

### 2. GitHub
1. Subí los archivos del `.zip` (`index.html`, `style.css`, `app.js`, `codigo.gs`, `README.md`) a la rama `main` de tu repositorio `ENFER1998/Total-Note` reemplazando los anteriores.
2. Recargá la página con `Ctrl + F5` para limpiar caché.

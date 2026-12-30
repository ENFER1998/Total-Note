# Total Note v2.3

Aplicación web de gestión comercial, taller, inventario y finanzas personales conectada a **Google Sheets** mediante **Google Apps Script**.

## Funcionalidades principales

- **Por Cobrar integrado al negocio:** usa **Nombre del cliente** y **Origen / motivo** (`Venta de artículo`, `Compra de repuesto`, `Reparación / Taller`, `Otro / Gasto adelantado`).
  - Se puede cargar directamente **al momento de la venta** (`Pagado al contado` o `Queda por cobrar / seña`) y **al momento del retiro en Taller** (`Pagado al retirar` o `Queda por cobrar / seña`).
- **Miniaturas en Inventario & Ventas:** fotos comprimidas en la columna H (`Miniatura`) con vista previa en venta y zoom al tocar.
- **Gastos detallados:** desglose por categoría, cantidad de movimientos, **Efectivo vs. Transferencia**, gráfico circular y cada gasto individual con fecha, método y monto.
- **Diseño moderno v2.3:** modo claro/oscuro, selector de mes, ojo de privacidad y responsive móvil/escritorio.

## Empezar en 0 (solo desde Apps Script)

En `codigo.gs` tenés la función `reiniciarPlanillaACero()`. Para limpiar todos los datos antiguos dejando solo los encabezados:
1. Abrí **Google Sheets → Extensiones → Apps Script**.
2. Pegá el nuevo `codigo.gs` y guardá.
3. En la barra superior del editor, elegí la función **`reiniciarPlanillaACero`** y hacé clic en **Ejecutar**.
4. Implementá una **Nueva versión** desde *Implementar → Gestionar implementaciones* para mantener la misma URL.

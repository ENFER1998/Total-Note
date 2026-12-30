# Total Note v3.0 (Final — Todo en la raíz)

Aplicación web instalable (PWA) con el logo, colores (`#1f2734`, `#7ba5a4`, `#eceae3`) y tipografía `Montserrat` oficiales de **Total Note**, conectada a **Google Sheets** y **Google Drive** mediante **Google Apps Script**.

## Qué incluye
- **Por Cobrar integrado:** `Nombre del cliente` + `Origen`, carga directa desde **Venta** y **Taller (al retiro)**, cobros parciales/totales e ingreso automático en `Caja_General`.
- **Fotos HD en Google Drive:** se suben en `1000 px` y se guardan en tu carpeta oficial (`109OR0RCnxK5qmPz0phgkEQVEcmkzdJoB`).
- **Ficha completa del artículo:** al tocar una imagen ves foto HD, categoría, stock, precio de venta, costo, ganancia y botones de **Editar** y **Vender**.
- **Gastos detallados:** gráfico circular, **Efectivo vs. Transferencia** y cada movimiento individual con fecha, método y monto.
- **PWA instalable en Chrome/Brave (PC y celular):** todos los íconos van sueltos en la raíz (sin subcarpetas).
- **Reinicio a 0 solo desde Apps Script:** función `reiniciarPlanillaACero()` en `codigo.gs` (no existe en el HTML).

## Actualización rápida
1. **Apps Script:** pegá `codigo.gs` (y en *Configuración → Mostrar manifiesto* pegá `appsscript.json` si te volvió a pedir permiso de Drive). Ejecutá `autorizarDrive()` una vez y desplegá **Nueva versión** (o **Nueva implementación**).
2. **GitHub:** subí todos los archivos sueltos del `.zip` (menos `appsscript.json` si querés, aunque no molesta) a la raíz de `main` y recargá con `Ctrl + F5`.

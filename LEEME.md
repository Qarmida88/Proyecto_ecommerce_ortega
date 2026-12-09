# KIMITA — Proyecto e-commerce para GitHub Pages

Prototipo académico de tienda online de amigurumis artesanales. Incluye el sitio, catálogo, imágenes, campañas, selector de productos, certificado ampliable de Michi, bolsa, checkout simulado, modelos de recomendación y salidas de ejemplo.

## Publicar en GitHub Pages

1. Descarga y descomprime `PROYECTO_ECOMMERCE_ORTEGA.ZIP`.
2. Crea un repositorio en GitHub (por ejemplo, `kimita-ecommerce`).
3. En el repositorio, elige **Add file → Upload files**.
4. Sube todo el contenido interior de la carpeta `PROYECTO_ECOMMERCE_ORTEGA`, de modo que `index.html` quede directamente en la raíz del repositorio. No subas únicamente el ZIP.
5. Confirma con **Commit changes**.
6. Abre **Settings → Pages**. En *Build and deployment*, selecciona **Deploy from a branch**, rama `main`, carpeta `/ (root)` y guarda.
7. Espera la URL publicada por GitHub Pages y compruébala desde otro dispositivo.

## Ejecutar localmente

Requiere Python 3.10+. Desde esta carpeta ejecuta:

```bash
python -m http.server 8000
```

Abre `http://localhost:8000`. No abras `index.html` con doble clic: el navegador puede bloquear la lectura de los archivos JSON.

## Recorridos implementados

- **Campaña Michis:** la imagen es solo una pieza visual. El único enlace es el botón **Conoce a Michi**, que abre la ficha de producto. Desde esa ficha, **Ver certificado ampliado** abre el certificado adjunto y permite ampliarlo.
- **Campaña de orientación:** la imagen es solo visual. El único enlace es **Encuentra tu favorito**, que lleva al formulario.
- **Formulario:** categorías Personajes, Animales y Mini llaveros; tramos de presupuesto hasta $10.000, $10.001–$20.000, más de $20.000 y sin límite. La página consume `data/recommendations.json`, aplica las restricciones de categoría, presupuesto y stock y muestra las recomendaciones correspondientes. Permite añadir el producto a la bolsa o volver a cambiar las respuestas.
- **Catálogo:** búsqueda, filtros, fichas y disponibilidad.
- **Bolsa:** permite cambiar cantidades y quitar productos con el icono de papelera.
- **Checkout:** punto de entrega en Plaza de Armas de Concepción ($2.000) o despacho simulado a Hualpén, Talcahuano, Concepción y San Pedro de la Paz.
- **Pedido:** se registra en el navegador y puede consultarse en el mismo dispositivo/navegador. No se procesa ningún pago.

## Catálogo y modelos

- `catalogo/catalogo_productos.csv` y `catalogo/catalogo_productos.json`: exportaciones editables del catálogo.
- `data/products.json`: catálogo que consume el sitio.
- `data/recommendations.json`: resultados de recomendación que consume el formulario.
- `modelos/train_recommender.py`: entrenamiento de Random Forest y K-Means con datos sintéticos.
- `modelos/Kimita_Modelos_Recomendacion.ipynb`: notebook del proceso.
- `modelos/synthetic_profiles.csv`: perfiles sintéticos utilizados para el entrenamiento.
- `salidas/recomendaciones.json`: copia de la salida generada.

Para regenerar los modelos instala dependencias y ejecuta:

```bash
pip install pandas numpy scikit-learn
python modelos/train_recommender.py
```

Los perfiles y resultados son sintéticos y se utilizan únicamente para demostración académica; no representan preferencias de clientes reales.

## Datos de prueba y limitaciones

La preparación de los productos es de 5 días. El punto de entrega cuesta $2.000. Los costos de despacho domiciliario son simulados y se muestran como tales. El pago es solo una simulación, sin pasarela ni cobro.

La bolsa, stock de demostración, pedidos y consultas utilizan `localStorage`. Los registros quedan en el navegador y no se sincronizan entre clientes o dispositivos. No existe backend ni validación de precios/stock en servidor. No se deben ingresar datos personales reales ni utilizar esta versión para ventas reales. Para producción se requiere backend seguro, pasarela de pago, gestión de inventario, privacidad y revisión legal.

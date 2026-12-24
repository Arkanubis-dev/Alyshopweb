const fs = require('fs');

const BASE_URL = 'https://maquillajepormayorvalmar.com/wp-json/wc/store/v1/products';

function limpiarTexto(texto) {
  return texto
    .replace(/&#8211;/g, '-')
    .replace(/&#38;/g, '&')
    .replace(/&ldquo;|&rdquo;/g, '')
    .replace(/,/g, ' ')
    .replace(/"/g, '')
    .trim();
}

async function descargarInventario() {
  let pagina = 1;
  let productosTotales = [];
  let hayMasPaginas = true;

  console.log('Consultando inventario de Valmar...');

  while (hayMasPaginas) {
    try {
      const res = await fetch(`${BASE_URL}?per_page=100&page=${pagina}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const productos = await res.json();

      if (productos.length === 0) {
        hayMasPaginas = false;
      } else {
        productosTotales = productosTotales.concat(productos);
        console.log(`Página ${pagina}: ${productos.length} productos obtenidos.`);
        pagina++;
      }
    } catch (error) {
      console.error(`Error en la página ${pagina}:`, error.message);
      hayMasPaginas = false;
    }
  }

  const filas = ['ID_Proveedor,Nombre,Slug,Precio,En_Stock,Existencias,URL'];

  for (const p of productosTotales) {
    const id = p.id;
    const nombre = limpiarTexto(p.name || '');
    const slug = p.slug || '';
    const precio = p.prices?.price || 0;
    const enStock = p.is_in_stock ? 'SI' : 'NO';
    const existencias = p.is_in_stock ? (p.add_to_cart?.maximum ?? 0) : 0;
    const url = p.permalink || '';

    filas.push(`${id},"${nombre}",${slug},${precio},${enStock},${existencias},${url}`);
  }

  fs.writeFileSync('inventario_valmar.csv', filas.join('\n'), 'utf8');
  console.log(`\n¡Listo! Se guardaron ${productosTotales.length} productos en inventario_valmar.csv`);
}

descargarInventario();

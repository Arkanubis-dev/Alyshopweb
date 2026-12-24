const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const CSV_PATH = path.resolve(process.cwd(), 'inventario_valmar.csv');
const DRY_RUN = process.argv.includes('--dry-run');

function loadLocalEnv() {
  for (const file of ['.env.local', '.env']) {
    const fullPath = path.resolve(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;
    const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (!process.env[key] && val) {
        process.env[key] = val;
      }
    }
  }
}

/**
 * Normaliza un nombre para emparejar de forma segura sin modificar el nombre guardado en BD:
 * - Decodifica entidades HTML básicas (&#8211;, &#8217;, &#38;, comillas)
 * - Quita tildes/acentos para emparejar "Fotógrafa" con "Fotografa"
 * - Unifica guiones (–, —, -), comas y espacios múltiples/tabs alrededor de guiones
 * - Aplica .trim().toLowerCase()
 */
function normalizarNombre(nombre) {
  return String(nombre || '')
    .replace(/&#8211;/g, '-')
    .replace(/&#8217;|&#039;|&rsquo;|&lsquo;/g, "'")
    .replace(/&#38;/g, '&')
    .replace(/&ldquo;|&rdquo;/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2013\u2014-]+/g, ' ')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function leerCsvValmar(csvPath) {
  if (!fs.existsSync(csvPath)) {
    throw new Error(
      `No se encontró ${path.basename(csvPath)}. Ejecuta primero: node sync-valmar.js`
    );
  }

  const raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) {
    throw new Error('El archivo inventario_valmar.csv está vacío o sin registros.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const idxNombre = headers.indexOf('Nombre');
  const idxExistencias = headers.indexOf('Existencias');

  if (idxNombre === -1 || idxExistencias === -1) {
    throw new Error(
      'El CSV no contiene las columnas requeridas "Nombre" y "Existencias".'
    );
  }

  const stockPorNombre = new Map();
  let filasValidas = 0;
  let duplicadosOmitidos = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const nombreRaw = (cols[idxNombre] || '').trim();
    const existenciasRaw = Number((cols[idxExistencias] || '').trim());

    if (!nombreRaw || !Number.isFinite(existenciasRaw)) continue;

    const existencias = Math.max(0, Math.floor(existenciasRaw));
    const key = normalizarNombre(nombreRaw);
    if (!key) continue;

    filasValidas++;
    if (stockPorNombre.has(key)) {
      // Si Valmar tiene dos productos distintos que colisionan al normalizar,
      // conservamos el mayor stock disponible para no dejar sin inventario por duplicado.
      const prev = stockPorNombre.get(key);
      if (existencias > prev.stock) {
        stockPorNombre.set(key, { nombreCsv: nombreRaw, stock: existencias });
      }
      duplicadosOmitidos++;
    } else {
      stockPorNombre.set(key, { nombreCsv: nombreRaw, stock: existencias });
    }
  }

  return {
    totalCsv: lines.length - 1,
    filasValidas,
    duplicadosOmitidos,
    stockPorNombre,
  };
}

async function fetchAllDbProducts(supabase) {
  const all = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('products')
      .select('id, name, stock')
      .order('name', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;

    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

async function main() {
  loadLocalEnv();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl) {
    throw new Error('Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL.');
  }
  if (!DRY_RUN && !serviceKey) {
    throw new Error(
      'Falta SUPABASE_SERVICE_ROLE_KEY para actualizar existencias en modo real.'
    );
  }

  const csvInfo = leerCsvValmar(CSV_PATH);

  let supabase = null;
  let dbProducts = null;

  if (serviceKey) {
    const candidate = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const probe = await candidate.from('products').select('id').limit(1);
    if (!probe.error) {
      supabase = candidate;
    } else if (!DRY_RUN) {
      throw new Error(
        `No se pudo autenticar con SUPABASE_SERVICE_ROLE_KEY (${probe.error.message}). Verifica que la clave vigente esté en .env.local o GitHub Secrets.`
      );
    } else {
      console.warn(
        `[aviso] SUPABASE_SERVICE_ROLE_KEY inválida (${probe.error.message}); usando NEXT_PUBLIC_SUPABASE_ANON_KEY solo para lectura de prueba (--dry-run).`
      );
    }
  }

  if (!supabase && DRY_RUN && anonKey) {
    supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  if (!supabase) {
    throw new Error('No hay credenciales válidas de Supabase configuradas.');
  }

  dbProducts = await fetchAllDbProducts(supabase);

  const coincidencias = [];
  const porActualizar = [];
  let mismoStock = 0;

  for (const prod of dbProducts) {
    const key = normalizarNombre(prod.name);
    if (!key) continue;

    const match = csvInfo.stockPorNombre.get(key);
    if (!match) {
      // Regla estricta: NO tocar productos de otros proveedores o no presentes en Valmar
      continue;
    }

    const stockActual = Math.max(0, Math.floor(Number(prod.stock) || 0));
    const stockNuevo = match.stock;

    coincidencias.push({
      id: prod.id,
      name: prod.name,
      stockActual,
      stockNuevo,
      cambio: stockActual !== stockNuevo,
    });

    if (stockActual === stockNuevo) {
      mismoStock++;
    } else {
      porActualizar.push({
        id: prod.id,
        name: prod.name,
        stockActual,
        stockNuevo,
      });
    }
  }

  console.log('====================================================');
  console.log(
    DRY_RUN
      ? 'MODO PRUEBA (--dry-run): NO SE MODIFICÓ LA BASE DE DATOS'
      : 'ACTUALIZACIÓN DE STOCK VALMAR EN SUPABASE'
  );
  console.log('====================================================');
  console.log(`Total de productos leídos del CSV: ${csvInfo.totalCsv}`);
  console.log(`Total de productos en mi base de datos: ${dbProducts.length}`);
  console.log(`Total de coincidencias encontradas por Nombre: ${coincidencias.length}`);
  console.log(`Productos con el mismo stock (sin cambios): ${mismoStock}`);
  console.log(
    DRY_RUN
      ? `Productos que serían actualizados: ${porActualizar.length}`
      : `Productos a actualizar: ${porActualizar.length}`
  );
  console.log(
    `Productos de otros proveedores / sin coincidencia (intactos): ${
      dbProducts.length - coincidencias.length
    }`
  );
  console.log('----------------------------------------------------');

  if (coincidencias.length > 0) {
    console.log('Coincidencias encontradas (Nombre | Stock anterior -> Stock nuevo):');
    for (const item of coincidencias) {
      const marca = item.cambio ? '[CAMBIA]' : '[IGUAL] ';
      console.log(
        `${marca} ${item.name.replace(/\s+/g, ' ').trim()} | ${item.stockActual} -> ${item.stockNuevo}`
      );
    }
    console.log('----------------------------------------------------');
  }

  if (DRY_RUN) {
    console.log('Prueba --dry-run finalizada sin escribir en Supabase.');
    return;
  }

  let actualizadosOk = 0;
  let errores = 0;

  for (const item of porActualizar) {
    const { error } = await supabase
      .from('products')
      .update({ stock: item.stockNuevo })
      .eq('id', item.id);

    if (error) {
      errores++;
      console.error(`Error actualizando "${item.name}": ${error.message}`);
    } else {
      actualizadosOk++;
    }
  }

  console.log(
    `Sincronización completada: ${actualizadosOk} actualizado(s), ${mismoStock} sin cambios, ${errores} error(es).`
  );

  if (errores > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Error en update-stock-valmar:', err.message);
  process.exit(1);
});

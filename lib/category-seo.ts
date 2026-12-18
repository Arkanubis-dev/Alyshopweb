export interface CategorySeoContent {
  heading: string;
  body: string;
}

const CATEGORY_SEO_MAP: Record<string, CategorySeoContent> = {
  "papeleria-y-oficina": {
    heading: "Papelería kawaii, útiles y artículos de oficina en Colombia",
    body: "Descubre cuadernos, bolígrafos, marcadores, agendas y papelería kawaii ideal para regalo o uso diario. Hacemos envíos rápidos desde Bogotá a toda Colombia, con envío gratis en compras desde $90.000 COP y pedidos directos por WhatsApp.",
  },
  perfumes: {
    heading: "Perfumería y fragancias en Colombia con envío seguro",
    body: "Encuentra perfumes y fragancias para mujer y hombre listos para regalar o disfrutar todos los días. Empacamos tu pedido con cuidado en Bogotá y despachamos a Medellín, Cali, Barranquilla y todo el país.",
  },
  "belleza-y-cuidado-personal": {
    heading: "Cosméticos, skincare y cuidado personal en alyshop",
    body: "Explora productos de belleza, maquillaje y cuidado personal seleccionados por su calidad y excelente precio en Colombia. Compra online sin filas y coordina entrega rápida contra entrega o transferencia por WhatsApp.",
  },
  "hogar-y-decoracion": {
    heading: "Artículos para el hogar, cocina y regalos útiles en Colombia",
    body: "Renueva tus espacios con accesorios prácticos para cocina, organización y decoración del hogar en Bogotá y toda Colombia. Aprovecha nuestras ofertas relámpago y envío gratis desde $90.000 COP.",
  },
  "juguetes-y-juegos": {
    heading: "Juguetes, peluches y detalles para regalar en Colombia",
    body: "Sorprende con juguetes, juegos y regalos especiales para niños, jóvenes y coleccionistas. Despachos confiables a todo el territorio colombiano y asesoría personalizada por WhatsApp.",
  },
  mascotas: {
    heading: "Accesorios y productos para consentir a tu mascota",
    body: "Encuentra juguetes, collares, bebederos y accesorios prácticos para perros y gatos en Colombia, con envíos seguros desde Bogotá y atención directa vía WhatsApp.",
  },
  "tecnologia-y-accesorios": {
    heading: "Tecnología y accesorios prácticos para tu día a día",
    body: "Descubre audífonos, relojes inteligentes, cargadores y gadgets al mejor precio en Colombia. Compra seguro con envío nacional y soporte directo por WhatsApp.",
  },
  "sex-shop": {
    heading: "Bienestar íntimo con envío 100% discreto en Colombia",
    body: "Explora nuestra línea de cuidado y bienestar íntimo con empaque totalmente reservado sin etiquetas visibles. Envíos seguros a Bogotá y toda Colombia.",
  },
};

export function getCategorySeoCopy(
  slug: string,
  categoryName: string
): CategorySeoContent {
  if (CATEGORY_SEO_MAP[slug]) {
    return CATEGORY_SEO_MAP[slug];
  }

  if (slug === "todos") {
    return {
      heading: "Catálogo completo alyshop Colombia: papelería kawaii, cosméticos, perfumes y regalos",
      body: "Explora todos nuestros productos disponibles con envío desde Bogotá a toda Colombia. Recibe envío gratis en pedidos desde $90.000 COP, acumula cupones y finaliza tu compra fácilmente por WhatsApp.",
    };
  }

  return {
    heading: `${categoryName} en alyshop Colombia`,
    body: `Compra ${categoryName.toLowerCase()} online con envío seguro a Bogotá y toda Colombia. Consulta disponibilidad en tiempo real, aplica cupones en tu carrito y coordina tu pedido fácil por WhatsApp.`,
  };
}

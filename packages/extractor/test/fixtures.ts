/** Trimmed-down product pages in the shapes real shops use. */

export const JSON_LD_GRAPH = `<!doctype html><html><head>
<title>Linen Duvet Cover | Hearth &amp; Home</title>
<meta property="og:title" content="Linen Duvet Cover - Hearth &amp; Home">
<meta property="og:image" content="/img/og-fallback.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
  {"@type":"WebSite","name":"Hearth & Home"},
  {"@type":"BreadcrumbList","itemListElement":[]},
  {"@type":"Product","name":"Linen Duvet Cover, Queen","description":"Stonewashed French linen.",
   "brand":{"@type":"Brand","name":"Hearth & Home"},
   "image":[{"@type":"ImageObject","url":"https://cdn.hearth.example/duvet-1.jpg"}],
   "offers":{"@type":"Offer","price":"189.00","priceCurrency":"USD","availability":"https://schema.org/InStock"}}
]}</script>
</head><body></body></html>`;

export const PRODUCT_GROUP = `<html><head>
<script type="application/ld+json">
{"@context":"https://schema.org/","@type":"ProductGroup","name":"Trail Runner 3","brand":"Stride",
 "hasVariant":[{"@type":"Product","name":"Trail Runner 3 - 9","image":"//cdn.stride.example/tr3.png",
   "offers":{"@type":"Offer","price":129.95,"priceCurrency":"GBP"}}]}
</script></head></html>`;

export const AGGREGATE_OFFER = `<html><head>
<script type="application/ld+json">[{"@type":"Organization","name":"Shop"},
{"@type":"Product","name":"Desk Lamp","image":"https://img.example/lamp.jpg",
 "offers":{"@type":"AggregateOffer","lowPrice":"1.299,00","highPrice":"1.499,00","priceCurrency":"EUR"}}]</script>
</head></html>`;

export const OG_ONLY = `<html><head>
<title>Handmade Ceramic Mug - Etsy</title>
<meta property="og:title" content="Handmade Ceramic Mug">
<meta property="og:description" content="Wheel-thrown stoneware mug, 12oz.">
<meta property="og:image" content="https://i.etsystatic.example/mug.jpg">
<meta property="og:site_name" content="Etsy">
<meta property="product:price:amount" content="34.00">
<meta property="product:price:currency" content="USD">
</head><body></body></html>`;

export const SHOPIFY_PAGE = `<html><head>
<link rel="canonical" href="https://shop.example/products/wool-beanie">
<meta property="og:type" content="product">
<meta property="og:title" content="Wool Beanie">
<meta property="og:price:amount" content="28.00">
<meta property="og:price:currency" content="CAD">
<meta property="og:image" content="http://shop.example/cdn/shop/files/beanie.jpg?v=1">
</head></html>`;

export const SHOPIFY_JSON = {
  product: {
    title: 'Wool Beanie',
    vendor: 'North Knits',
    body_html: '<p>Merino wool, <strong>one size</strong>.</p>',
    variants: [{ price: '28.00', price_currency: 'CAD' }],
    image: { src: 'https://cdn.shopify.example/beanie.jpg' },
  },
};

export const MICRODATA = `<html><head><title>Board Game Store</title></head><body>
<div itemscope itemtype="https://schema.org/Product">
  <h1 itemprop="name">Settlers of the Valley</h1>
  <img itemprop="image" src="/images/valley.jpg" alt="">
  <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
    <span itemprop="priceCurrency" content="GBP">£</span><span itemprop="price" content="42.50">42.50</span>
  </div>
</div></body></html>`;

export const NO_DATA = `<html><head><title>Access denied</title></head><body>Please verify you are human.</body></html>`;

export const BROKEN_JSON_LD = `<html><head>
<script type="application/ld+json">{ this is not json </script>
<meta property="og:title" content="Fallback Title">
<meta property="og:image" content="https://img.example/fallback.jpg">
</head></html>`;

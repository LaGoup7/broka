import { isMainlandPostalCode } from '../shipping.js';

export default function handler(req, res) {
  const postal = String(req.query.cp ?? '');
  const weight = Number(req.query.weight);
  const production = process.env.VERCEL_ENV === 'production' || (!process.env.VERCEL_ENV && !process.env.BROKA_DEV_URL);
  const brand = (process.env.MONDIAL_RELAY_BRAND || (production ? '' : 'BDTEST')).trim().toUpperCase();
  const validBrand = /^[A-Z0-9]{1,8}$/.test(brand) && (!production || !brand.startsWith('BDTEST'));
  const ready = validBrand && isMainlandPostalCode(postal) && Number.isSafeInteger(weight) && weight > 0;
  const options = ready ? JSON.stringify({
    Target: '#mr-output',
    Brand: brand.padEnd(8, ' '),
    PostCode: postal,
    Country: 'FR',
    AllowedCountries: 'FR',
    ColLivMod: '24R',
    Weight: weight,
    MapScrollWheel: false,
    Responsive: true,
  }) : '{}';

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Choisir un Point Relais Mondial Relay</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; color: #112015; }
    #mr-zone { width: 100%; }
  </style>
</head>
<body>
  <input type="hidden" id="mr-output">
  <div id="mr-zone"></div>
  ${ready ? `
  <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://widget.mondialrelay.com/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js"></script>` : ''}
  <script>
    function notify(type, data) {
      window.parent.postMessage({ source: 'broka-mondial-relay', type, data }, window.location.origin);
    }

    function resize() {
      notify('resize', document.body.getBoundingClientRect().height);
    }

    if (${ready} && typeof window.L !== 'undefined' && window.jQuery?.fn?.MR_ParcelShopPicker) {
      new ResizeObserver(resize).observe(document.body);
      try {
        window.jQuery('#mr-zone').MR_ParcelShopPicker({
          ...${options},
          OnNoResultReturned: () => notify('empty'),
          OnParcelShopSelected: point => notify('selected', {
            id: String(point.ID ?? '').trim(),
            name: point.Nom,
            street: [point.Adresse1, point.Adresse2].filter(Boolean).join(' '),
            city: point.Ville,
            postal: String(point.CP ?? '').trim(),
            country: String(point.Pays ?? '').trim(),
          }),
        });
        notify('ready');
      } catch {
        notify('unavailable');
      }
    } else {
      notify('unavailable');
    }
  </script>
</body>
</html>`);
}

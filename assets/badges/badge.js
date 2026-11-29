const SIZE = 1024;
const BACKPLATE = new URL('./badge_standard_backplate.png', import.meta.url);
const ARTWORK = { x: 55, y: 55, width: 940, height: 940 };

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load badge image: ${url}`));
    image.src = url;
  });
}

export class Badge {
  constructor({ id, name, description = {}, media }, { locale = 'en', fontFamily = 'Impact, "Arial Narrow", sans-serif' } = {}) {
    if (!id || !name?.en || !media?.icon) {
      throw new TypeError('Badge requires an id, an English name, and a media icon.');
    }
    const coordinates = (media.coordinates ?? '0, 0').split(',').map(value => Number(value.trim()));
    const scale = Number(media.scale ?? 1);
    const flipped = Boolean(media.flipped ?? false);
    if (coordinates.length !== 2 || coordinates.some(value => !Number.isFinite(value))) {
      throw new TypeError(`Badge "${id}" requires two numeric media coordinates.`);
    }
    this.id = id;
    this.name = name;
    this.description = description;
    this.icon = new URL(`./badges/${media.icon}`, import.meta.url);
    this.coordinates = coordinates;
    this.scale = scale;
    this.flipped = flipped;
    this.locale = locale;
    this.fontFamily = fontFamily;
  }

  static async load(id, options = {}) {
    const response = await fetch(new URL('./badge_mapping.json', import.meta.url));
    if (!response.ok) throw new Error(`Could not load badge mapping: HTTP ${response.status}`);
    const mapping = await response.json();
    if (!Object.hasOwn(mapping, id)) throw new RangeError(`Unknown badge: "${id}".`);
    return new Badge({ ...mapping[id], id }, options);
  }

  translate(labels, locale = this.locale) {
    const normalized = locale.toLowerCase().replaceAll('_', '-');
    return labels[normalized] ?? labels[normalized.split('-')[0]] ?? labels.en ?? '';
  }

  async draw(locale = this.locale, { width = SIZE, height = SIZE } = {}) {
    for (const value of [width, height]) {
      if (!Number.isInteger(value) || value < 1 || value > 4096) {
        throw new RangeError('Badge dimensions must be integers from 1 to 4096.');
      }
    }
    const title = this.translate(this.name, locale);
    const description = this.translate(this.description, locale);
    const lettering = title.toLocaleUpperCase(locale.replaceAll('_', '-'));
    const [backplate, icon] = await Promise.all([loadImage(BACKPLATE), loadImage(this.icon)]);
    if (document.fonts) await document.fonts.load(`900 64px ${this.fontFamily}`, lettering);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.lang = locale;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', [title, description].filter(Boolean).join('. '));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create a 2D rendering context.');
    const scale = Math.min(width, height) / SIZE;
    ctx.translate((width - SIZE * scale) / 2, (height - SIZE * scale) / 2);
    ctx.scale(scale, scale);
    ctx.drawImage(backplate, 0, 0, SIZE, SIZE);

    const iconScale = Math.min(ARTWORK.width / icon.naturalWidth, ARTWORK.height / icon.naturalHeight) * this.scale;
    const iconWidth = icon.naturalWidth * iconScale;
    const iconHeight = icon.naturalHeight * iconScale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARTWORK.x, ARTWORK.y, ARTWORK.width, ARTWORK.height);
    ctx.clip();
    const dx = ARTWORK.x + (ARTWORK.width - iconWidth) / 2 - this.coordinates[0]
    const dy = ARTWORK.y + (ARTWORK.height - iconHeight) / 2 + this.coordinates[1];

    if (this.flipped) {
      ctx.translate((ARTWORK.width + iconWidth) / 2 + dx, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(icon,
        dx, dy,
        iconWidth, iconHeight
      );
      ctx.translate(-(ARTWORK.width + iconWidth) / 2 - dx, 0);
    } else {
      ctx.drawImage(icon,
        dx, dy,
        iconWidth, iconHeight
      );
    }

    ctx.restore();
    this.drawTitle(ctx, lettering);
    return canvas;
  }

  drawTitle(ctx, text) {
    ctx.fillStyle = '#292820';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 64;
    for (; size >= 20; size--) {
      ctx.font = `900 ${size}px ${this.fontFamily}`;
      if (ctx.measureText(text).width <= 510) break;
    }
    if (size < 20) throw new RangeError(`Badge "${this.id}" label is too long: "${text}".`);
    ctx.fillText(text, 512, 780);
  }
}

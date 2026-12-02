import type { CSSProperties } from 'react';
import type { Fill } from 'pptxtojson';

export function fillToCss(fill?: Fill): CSSProperties {
  if (!fill) return {};

  if (fill.type === 'color') {
    return { backgroundColor: fill.value || 'transparent' };
  }

  if (fill.type === 'gradient') {
    const { path, rot, colors } = fill.value;
    const stops = colors
      .map((c) => `${c.color} ${c.pos}`)
      .join(', ');
    if (path === 'circle' || path === 'rect' || path === 'shape') {
      return {
        backgroundImage: `radial-gradient(circle, ${stops})`,
      };
    }
    // OOXML rot: 0deg is left-to-right; CSS linear-gradient 0deg is bottom-to-top
    const cssAngle = ((rot ?? 0) + 90) % 360;
    return {
      backgroundImage: `linear-gradient(${cssAngle}deg, ${stops})`,
    };
  }

  if (fill.type === 'image') {
    const src = fill.value.blob || fill.value.base64;
    if (!src) return {};
    return {
      backgroundImage: `url("${src}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }

  if (fill.type === 'pattern') {
    return {
      backgroundColor: fill.value.backgroundColor || fill.value.foregroundColor || 'transparent',
    };
  }

  return {};
}

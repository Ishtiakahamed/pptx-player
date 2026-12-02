'use client';

import React, { useId, useState } from 'react';
import type { Element as PptxElement, Shape, Text } from 'pptxtojson';
import type { SlideAnimationNode } from '@/types/presentation';
import { AnimatedElementWrapper } from './AnimatedElementWrapper';
import { ChartRenderer } from './ChartRenderer';
import { fillToCss } from './fillStyle';

interface SlideElementRendererProps {
  element: PptxElement;
  animations: SlideAnimationNode[];
  currentStep: number;
  slideSize: { width: number; height: number };
  isThumbnail?: boolean;
  isPlaying?: boolean;
}

function getTransform(rotate?: number, isFlipH?: boolean, isFlipV?: boolean): string | undefined {
  const parts: string[] = [];
  if (rotate) parts.push(`rotate(${rotate}deg)`);
  if (isFlipH) parts.push('scaleX(-1)');
  if (isFlipV) parts.push('scaleY(-1)');
  return parts.length > 0 ? parts.join(' ') : undefined;
}

function getVAlignJustify(vAlign?: string): string {
  if (vAlign === 'mid' || vAlign === 'middle' || vAlign === 'ctr') return 'center';
  if (vAlign === 'b' || vAlign === 'bottom') return 'flex-end';
  return 'flex-start';
}

function renderShapeSvgFill(
  shape: Shape,
  gradId: string,
  vbWidth: number,
  vbHeight: number
): { fillAttr: string; defs: React.ReactNode } {
  const fill = shape.fill;
  if (!fill) return { fillAttr: 'none', defs: null };
  if (fill.type === 'color') {
    return { fillAttr: fill.value || 'none', defs: null };
  }
  if (fill.type === 'image') {
    const src = fill.value.blob || fill.value.base64;
    if (!src) return { fillAttr: 'none', defs: null };
    return {
      fillAttr: `url(#${gradId})`,
      defs: (
        <pattern
          id={gradId}
          patternUnits="userSpaceOnUse"
          width={Math.max(vbWidth, 1)}
          height={Math.max(vbHeight, 1)}
        >
          <image
            href={src}
            x={0}
            y={0}
            width={Math.max(vbWidth, 1)}
            height={Math.max(vbHeight, 1)}
            preserveAspectRatio="none"
          />
        </pattern>
      ),
    };
  }
  if (fill.type === 'gradient') {
    const { path, rot, colors } = fill.value;
    if (path === 'circle' || path === 'rect' || path === 'shape') {
      return {
        fillAttr: `url(#${gradId})`,
        defs: (
          <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
            {colors.map((c, idx) => (
              <stop key={idx} offset={c.pos} stopColor={c.color} />
            ))}
          </radialGradient>
        ),
      };
    }
    const rad = (((rot ?? 0) + 90) * Math.PI) / 180;
    const x1 = `${50 - Math.sin(rad) * 50}%`;
    const y1 = `${50 + Math.cos(rad) * 50}%`;
    const x2 = `${50 + Math.sin(rad) * 50}%`;
    const y2 = `${50 - Math.cos(rad) * 50}%`;
    return {
      fillAttr: `url(#${gradId})`,
      defs: (
        <linearGradient id={gradId} x1={x1} y1={y1} x2={x2} y2={y2}>
          {colors.map((c, idx) => (
            <stop key={idx} offset={c.pos} stopColor={c.color} />
          ))}
        </linearGradient>
      ),
    };
  }
  if (fill.type === 'pattern') {
    return { fillAttr: fill.value.backgroundColor || fill.value.foregroundColor || 'none', defs: null };
  }
  return { fillAttr: 'none', defs: null };
}

const ShapeOrTextView: React.FC<{ el: Shape | Text }> = ({ el }) => {
  const gradId = useId().replace(/:/g, '_');
  const isShape = el.type === 'shape';
  const hasSvgPath = isShape && Boolean(el.path);
  const inset = el.textInset;
  const paddingStyle: React.CSSProperties = inset
    ? {
        paddingLeft: `${inset.l}px`,
        paddingTop: `${inset.t}px`,
        paddingRight: `${inset.r}px`,
        paddingBottom: `${inset.b}px`,
      }
    : { padding: '4px 6px' };

  const borderStyle: React.CSSProperties =
    !hasSvgPath && el.borderWidth > 0
      ? {
          borderStyle: el.borderType || 'solid',
          borderWidth: `${el.borderWidth}px`,
          borderColor: el.borderColor || '#000',
        }
      : {};

  const shadowStyle: React.CSSProperties = el.shadow
    ? {
        boxShadow: hasSvgPath
          ? undefined
          : `${el.shadow.h}px ${el.shadow.v}px ${el.shadow.blur}px ${el.shadow.color}`,
        filter: hasSvgPath
          ? `drop-shadow(${el.shadow.h}px ${el.shadow.v}px ${el.shadow.blur}px ${el.shadow.color})`
          : undefined,
      }
    : {};

  const radiusStyle: React.CSSProperties =
    isShape && el.shapType === 'ellipse'
      ? { borderRadius: '9999px' }
      : isShape && el.shapType === 'roundRect'
        ? { borderRadius: '10px' }
        : {};

  const vbWidth = Math.max(isShape && el.pathViewBox ? el.pathViewBox.width : el.width, 1);
  const vbHeight = Math.max(isShape && el.pathViewBox ? el.pathViewBox.height : el.height, 1);
  const vbX = isShape && el.pathViewBox ? el.pathViewBox.x : 0;
  const vbY = isShape && el.pathViewBox ? el.pathViewBox.y : 0;
  const isZeroDimLine = isShape && (el.width === 0 || el.height === 0);

  const { fillAttr, defs } = isShape
    ? renderShapeSvgFill(el, gradId, vbWidth, vbHeight)
    : { fillAttr: 'none', defs: null };

  const vb = `${vbX} ${vbY} ${vbWidth} ${vbHeight}`;
  const headMarkerId = `${gradId}_head`;
  const tailMarkerId = `${gradId}_tail`;
  const hasHeadArrow = isShape && el.headEnd?.type && el.headEnd.type !== 'none';
  const hasTailArrow = isShape && el.tailEnd?.type && el.tailEnd.type !== 'none';
  const strokeColor = el.borderWidth > 0 ? el.borderColor : 'none';

  return (
    <div
      className="w-full h-full relative"
      style={{
        ...(!hasSvgPath ? fillToCss(el.fill) : {}),
        ...borderStyle,
        ...shadowStyle,
        ...radiusStyle,
      }}
    >
      {hasSvgPath && isShape && (
        <svg
          width="100%"
          height="100%"
          viewBox={vb}
          preserveAspectRatio={isZeroDimLine ? 'xMinYMin meet' : 'none'}
          className="absolute inset-0 overflow-visible pointer-events-none"
        >
          {(defs || hasHeadArrow || hasTailArrow) && (
            <defs>
              {defs}
              {hasHeadArrow && (
                <marker
                  id={headMarkerId}
                  viewBox="0 0 10 10"
                  refX="2"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={el.borderColor || '#000'} />
                </marker>
              )}
              {hasTailArrow && (
                <marker
                  id={tailMarkerId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={el.borderColor || '#000'} />
                </marker>
              )}
            </defs>
          )}
          <path
            d={el.path}
            fill={el.strokeOnly ? 'none' : fillAttr}
            stroke={strokeColor}
            strokeWidth={el.borderWidth || 0}
            strokeLinecap="round"
            markerStart={hasHeadArrow ? `url(#${headMarkerId})` : undefined}
            markerEnd={hasTailArrow ? `url(#${tailMarkerId})` : undefined}
            strokeDasharray={
              el.borderStrokeDasharray && el.borderStrokeDasharray !== '0'
                ? el.borderStrokeDasharray
                : undefined
            }
          />
        </svg>
      )}
      {el.content && (
        <div
          className="w-full h-full relative z-10 flex flex-col overflow-hidden pptx-richtext"
          style={{
            justifyContent: getVAlignJustify(el.vAlign),
            ...paddingStyle,
            wordBreak: el.wrap === false ? 'normal' : 'break-word',
          }}
          dangerouslySetInnerHTML={{ __html: el.content }}
        />
      )}
    </div>
  );
};

const ImageView: React.FC<{ el: Extract<PptxElement, { type: 'image' }> }> = ({ el }) => {
  const [imgError, setImgError] = useState(false);
  const src = el.blob || el.base64;

  if (!src || imgError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-neutral-800/40 border border-white/15 text-[10px] text-neutral-300 rounded">
        Unsupported / Missing Image
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      draggable={false}
      onError={() => setImgError(true)}
      className="w-full h-full object-fill select-none"
      style={{
        borderRadius: el.geom === 'ellipse' ? '9999px' : undefined,
        borderWidth: el.borderWidth ? `${el.borderWidth}px` : undefined,
        borderStyle: el.borderWidth ? el.borderType || 'solid' : undefined,
        borderColor: el.borderWidth ? el.borderColor : undefined,
      }}
    />
  );
};

export const SlideElementRenderer: React.FC<SlideElementRendererProps> = ({
  element,
  animations,
  currentStep,
  slideSize,
  isThumbnail = false,
  isPlaying = false,
}) => {
  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.left}px`,
    top: `${element.top}px`,
    width: `${Math.max(element.width, 2)}px`,
    height: `${Math.max(element.height, 2)}px`,
    zIndex: element.order,
    transform: getTransform(
      'rotate' in element ? element.rotate : undefined,
      'isFlipH' in element ? element.isFlipH : undefined,
      'isFlipV' in element ? element.isFlipV : undefined
    ),
    transformOrigin: 'center center',
  };

  let inner: React.ReactNode = null;

  if (element.type === 'shape' || element.type === 'text') {
    inner = <ShapeOrTextView el={element} />;
  } else if (element.type === 'image') {
    inner = <ImageView el={element} />;
  } else if (element.type === 'table') {
    inner = (
      <table
        className="w-full h-full border-collapse table-fixed"
        style={{
          borderTop: element.borders?.top
            ? `${element.borders.top.borderWidth}px ${element.borders.top.borderType} ${element.borders.top.borderColor}`
            : undefined,
          borderBottom: element.borders?.bottom
            ? `${element.borders.bottom.borderWidth}px ${element.borders.bottom.borderType} ${element.borders.bottom.borderColor}`
            : undefined,
          borderLeft: element.borders?.left
            ? `${element.borders.left.borderWidth}px ${element.borders.left.borderType} ${element.borders.left.borderColor}`
            : undefined,
          borderRight: element.borders?.right
            ? `${element.borders.right.borderWidth}px ${element.borders.right.borderType} ${element.borders.right.borderColor}`
            : undefined,
        }}
      >
        <tbody>
          {element.data.map((row, rIdx) => (
            <tr key={rIdx} style={{ height: element.rowHeights?.[rIdx] ? `${element.rowHeights[rIdx]}px` : undefined }}>
              {row.map((cell, cIdx) => {
                if (cell.vMerge || cell.hMerge) return null;
                return (
                  <td
                    key={cIdx}
                    rowSpan={cell.rowSpan}
                    colSpan={cell.colSpan}
                    style={{
                      width: element.colWidths?.[cIdx] ? `${element.colWidths[cIdx]}px` : undefined,
                      backgroundColor: cell.fillColor || 'transparent',
                      color: cell.fontColor,
                      fontWeight: cell.fontBold ? 700 : undefined,
                      verticalAlign:
                        cell.vAlign === 'mid' || cell.vAlign === 'middle'
                          ? 'middle'
                          : cell.vAlign === 'b' || cell.vAlign === 'bottom'
                            ? 'bottom'
                            : 'top',
                      padding: '4px 6px',
                      borderTop: cell.borders?.top
                        ? `${cell.borders.top.borderWidth}px ${cell.borders.top.borderType} ${cell.borders.top.borderColor}`
                        : '1px solid rgba(0,0,0,0.12)',
                      borderBottom: cell.borders?.bottom
                        ? `${cell.borders.bottom.borderWidth}px ${cell.borders.bottom.borderType} ${cell.borders.bottom.borderColor}`
                        : '1px solid rgba(0,0,0,0.12)',
                      borderLeft: cell.borders?.left
                        ? `${cell.borders.left.borderWidth}px ${cell.borders.left.borderType} ${cell.borders.left.borderColor}`
                        : '1px solid rgba(0,0,0,0.12)',
                      borderRight: cell.borders?.right
                        ? `${cell.borders.right.borderWidth}px ${cell.borders.right.borderType} ${cell.borders.right.borderColor}`
                        : '1px solid rgba(0,0,0,0.12)',
                    }}
                    dangerouslySetInnerHTML={{ __html: cell.text || '' }}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    );
  } else if (element.type === 'chart') {
    inner = <ChartRenderer chart={element} />;
  } else if (element.type === 'video') {
    inner = element.blob ? (
      <video
        src={element.blob}
        controls={!isThumbnail}
        autoPlay={!isThumbnail && isPlaying}
        muted={isThumbnail}
        playsInline
        className="w-full h-full object-contain bg-black rounded-sm"
      />
    ) : (
      <div className="w-full h-full flex items-center justify-center bg-neutral-900 text-xs text-neutral-400">
        Video unavailable
      </div>
    );
  } else if (element.type === 'audio') {
    inner = isThumbnail ? (
      <div className="w-full h-full flex items-center justify-center bg-neutral-800/80 rounded text-[10px] text-white">
        Audio
      </div>
    ) : (
      <audio src={element.blob} controls className="w-full h-full" />
    );
  } else if (element.type === 'group') {
    inner = (
      <div className="w-full h-full relative">
        {element.elements.map((child, idx) => (
          <SlideElementRenderer
            key={`${child.id}-${idx}`}
            element={child}
            animations={animations}
            currentStep={currentStep}
            slideSize={slideSize}
            isThumbnail={isThumbnail}
            isPlaying={isPlaying}
          />
        ))}
      </div>
    );
  } else if (element.type === 'diagram') {
    inner = (
      <div className="w-full h-full relative">
        {element.elements.map((child, idx) => (
          <SlideElementRenderer
            key={`${child.id}-${idx}`}
            element={child}
            animations={animations}
            currentStep={currentStep}
            slideSize={slideSize}
            isThumbnail={isThumbnail}
            isPlaying={isPlaying}
          />
        ))}
      </div>
    );
  } else if (element.type === 'math') {
    const src = element.picBlob || element.picBase64;
    inner = src ? (
      <img src={src} alt={element.text || 'Equation'} className="w-full h-full object-contain" />
    ) : (
      <div className="w-full h-full flex items-center justify-center text-xs font-mono">
        {element.text || element.latex}
      </div>
    );
  }

  return (
    <AnimatedElementWrapper
      spid={element.id}
      animations={animations}
      currentStep={currentStep}
      slideSize={slideSize}
      isThumbnail={isThumbnail}
      style={baseStyle}
    >
      {inner}
    </AnimatedElementWrapper>
  );
};

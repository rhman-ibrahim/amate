import React, { useEffect, useRef, useState } from 'react';
import {
  Renderer,
  Stave,
  StaveNote,
  StaveTie,
  Voice,
  Formatter,
  Accidental,
  Articulation,
  Curve,
  Beam
} from 'vexflow';

const ACTIVE_COLOR = '#f59e0b'; // amber-500

const setElementPalette = (el, color) => {
  if (!el) return;
  const tag = el.tagName?.toLowerCase();
  if (tag === 'text') {
    el.setAttribute('fill', color);
    el.style.fill = color;
    return;
  }

  const currentFill = el.getAttribute('fill');
  const currentStroke = el.getAttribute('stroke');

  if (currentFill !== 'none') {
    el.setAttribute('fill', color);
    el.style.fill = color;
  }
  if (currentStroke !== 'none') {
    el.setAttribute('stroke', color);
    el.style.stroke = color;
  }
};

const applyActiveNoteColors = (container, activeIndex, inkColor) => {
  if (!container) return;

  const groups = container.querySelectorAll('[data-note-index]');
  groups.forEach((group) => {
    const idx = Number(group.getAttribute('data-note-index'));
    const isActive = idx === activeIndex;
    const color = isActive ? ACTIVE_COLOR : inkColor;

    group.setAttribute('data-active', isActive ? 'true' : 'false');
    setElementPalette(group, color);

    const targets = group.querySelectorAll('path, ellipse, circle, rect, polygon, text, g');
    targets.forEach((el) => {
      if (el.getAttribute('fill') === 'none' && el.getAttribute('stroke') === 'none') {
        return;
      }
      setElementPalette(el, color);
    });
  });
};

const VexFlowSystem = ({
  system,
  clef = 'treble',
  beatsPerBar = 4,
  activeIndex = -1,
  isActiveSystem = false,
  theme = 'light',
  keySignature = 'C',
  systemRef
}) => {
  const hostRef = useRef(null);
  const isDark = theme === 'dark';
  const inkColor = isDark ? '#f1f5f9' : '#0f172a';

  const [containerWidth, setContainerWidth] = useState(640);

  useEffect(() => {
    const el = hostRef.current?.parentElement;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let lastWidth = Math.round(el.clientWidth);
    if (lastWidth > 0) setContainerWidth(lastWidth);

    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect?.width ?? 0);
      if (next > 0 && Math.abs(next - lastWidth) >= 12) {
        lastWidth = next;
        setContainerWidth(next);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = '';

    const isCompact = containerWidth < 720;
    const events = system.notes || [];
    const noteCount = events.length;
    const accidentalCount = events.filter((n) => !n.isRest && n.accidental).length;

    const perNoteSpacing = isCompact ? 30 : 46;
    const accidentalSpacing = isCompact ? 12 : 20;
    const baseMinWidth = isCompact ? 220 : 280;
    const minDensityWidth =
      baseMinWidth + noteCount * perNoteSpacing + accidentalCount * accidentalSpacing;

    const cardInnerWidth = Math.max(240, containerWidth - (isCompact ? 8 : 24));
    const shouldScroll = minDensityWidth > cardInnerWidth;
    const width = shouldScroll ? minDensityWidth : cardInnerWidth;
    const height = isCompact ? 168 : 184;

    const staveX = isCompact ? 6 : 12;
    const staveWidth = Math.max(200, width - staveX * 2);
    const reservedLeft =
      system.startBar === 0 ? (isCompact ? 82 : 112) : isCompact ? 46 : 66;
    const rightPad = isCompact ? 12 : 28;
    const formatWidth = Math.max(100, staveWidth - reservedLeft - rightPad);

    const renderer = new Renderer(host, Renderer.Backends.SVG);
    renderer.resize(width, height);
    const context = renderer.getContext();

    const stave = new Stave(staveX, isCompact ? 38 : 44, staveWidth);
    stave.addClef(clef);
    if (keySignature && keySignature !== 'C') {
    stave.addKeySignature(keySignature);
    }
    if (system.startBar === 0) {
    stave.addTimeSignature(`${beatsPerBar}/4`);
    }
    stave.setContext(context).draw();

    const vfNoteMap = new Map();
    const curvesToDraw = [];

    if (events.length > 0) {
      const staveNotes = events.map((ev) => {
        const key = ev.isRest
          ? clef === 'bass'
            ? 'D/3'
            : 'B/4'
          : `${ev.letter.toLowerCase()}/${ev.octave}`;

        const note = new StaveNote({
          keys: [key],
          duration: ev.vfDuration,
          clef
        });

        if (!ev.isRest && (ev.accidental === '#' || ev.accidental === 'b')) {
          note.addModifier(new Accidental(ev.accidental), 0);
        }

        if (!ev.isRest && (ev.bows === 'D' || ev.bows === 'U')) {
          const code = ev.bows === 'D' ? 'a,' : 'am';
          note.addModifier(new Articulation(code).setPosition(3), 0);
        }

        vfNoteMap.set(ev.index, { ev, note });
        return note;
      });

      const voice = new Voice({ num_beats: beatsPerBar, beat_value: 4 }).setStrict(false);
      voice.addTickables(staveNotes);

      new Formatter().joinVoices([voice]).format([voice], formatWidth);

      const beamables = staveNotes.filter((n) => n.getDuration() === '8');
      const beams = beamables.length >= 2 ? Beam.generateBeams(beamables) : [];

      voice.draw(context, stave);
      beams.forEach((beam) => beam.setContext(context).draw());

      events.forEach((ev, i) => {
        const el = staveNotes[i]?.getSVGElement?.();
        if (!el) return;
        el.setAttribute('data-note-index', String(ev.index));
      });

      events.forEach((ev) => {
        if (!ev.isRest && ev.tieNext && vfNoteMap.has(ev.index + 1)) {
          const fromEntry = vfNoteMap.get(ev.index);
          const toEntry = vfNoteMap.get(ev.index + 1);
          if (fromEntry && toEntry && !toEntry.ev.isRest) {
            curvesToDraw.push({
              kind: 'tie',
              from: fromEntry.note,
              to: toEntry.note
            });
          }
        }
      });
    }

    const slurBuckets = new Map();
    events.forEach((ev) => {
      if (!ev.slurGroup) return;
      if (!slurBuckets.has(ev.slurGroup)) slurBuckets.set(ev.slurGroup, []);
      const entry = vfNoteMap.get(ev.index);
      if (entry) slurBuckets.get(ev.slurGroup).push(entry.note);
    });

    slurBuckets.forEach((groupNotes) => {
      if (groupNotes.length >= 2) {
        curvesToDraw.push({
          kind: 'slur',
          from: groupNotes[0],
          to: groupNotes[groupNotes.length - 1]
        });
      }
    });

    curvesToDraw.forEach(({ kind, from, to }) => {
      if (kind === 'tie') {
        new StaveTie({
          firstNote: from,
          lastNote: to,
          firstIndices: [0],
          lastIndices: [0]
        })
          .setContext(context)
          .draw();
      } else {
        new Curve(from, to, {
          cps: [
            { x: 0, y: isCompact ? 12 : 16 },
            { x: 0, y: isCompact ? 12 : 16 }
          ]
        })
          .setContext(context)
          .draw();
      }
    });

    const svg = host.querySelector('svg');
    if (svg) {
      svg.style.maxWidth = shouldScroll ? 'none' : '100%';
      svg.style.display = 'block';
      svg
        .querySelectorAll('path, line, rect, polygon, ellipse, circle, text')
        .forEach((shape) => {
          const tag = shape.tagName?.toLowerCase();
          if (tag === 'text') {
            shape.setAttribute('fill', inkColor);
            shape.style.fill = inkColor;
            return;
          }
          if (shape.getAttribute('fill') !== 'none') {
            shape.setAttribute('fill', inkColor);
            shape.style.fill = inkColor;
          }
          if (shape.getAttribute('stroke') !== 'none') {
            shape.setAttribute('stroke', inkColor);
            shape.style.stroke = inkColor;
          }
        });
    }

    applyActiveNoteColors(host, activeIndex, inkColor);

    try {
        if (keySignature && keySignature !== 'C') {
            stave.addKeySignature(keySignature);
        }
        } catch (err) {
        console.warn('Unsupported keySignature:', keySignature, err);
        }

  }, [system, clef, beatsPerBar, containerWidth, inkColor, keySignature]);

  useEffect(() => {
    applyActiveNoteColors(hostRef.current, activeIndex, inkColor);
  }, [activeIndex, inkColor]);

  return (
    <div
      ref={(el) => {
        if (systemRef) systemRef.current = el;
      }}
      className={`bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border p-2 sm:p-3 overflow-x-auto transition-colors ${
        isActiveSystem
          ? 'border-amber-400/80 dark:border-amber-500/70'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 px-1.5 sm:px-2 mb-1">
        m.{system.startBar + 1}
      </div>
      <div ref={hostRef} className="select-none w-full" />
    </div>
  );
};

export default VexFlowSystem;